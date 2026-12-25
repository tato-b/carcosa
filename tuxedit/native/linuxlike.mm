/*---------------------------------------------------------------------------------------------
 *  Copyright (c) the Tuxedit contributors. All rights reserved.
 *  Licensed under the MIT License. See LICENSE.txt in the project root for license information.
 *--------------------------------------------------------------------------------------------*/

// What the window manager and the toolkit do on a Linux desktop, for the windows
// of Electron on macOS. Loaded into the main process, see
// src/vs/platform/windows/electron-main/linuxlike.ts.
//
// - Windows: top corners with a radius of 12, square at the bottom, the shadow of
//   GTK windows, and a work area that leaves out the panels of other apps.
// - Keyboard: Option is Alt and not a key for special characters, Command can be
//   used as Ctrl, and text fields have the editing keys of Linux.
// - Drag and drop: the modifier keys belong to the app.

#include <node_api.h>
#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#import <objc/message.h>
#include <algorithm>
#include <cmath>
#include <vector>

#pragma mark - State of a window

@interface TuxWindowState : NSObject
@property (weak) NSWindow* window;
@property BOOL maximized;
@property BOOL fullscreen;
@property BOOL tiled;
@property BOOL dark;
@end

static void updateWindow(NSWindow* window);
static void updateTiled(NSWindow* window);

@implementation TuxWindowState
- (void)frameChanged:(NSNotification*)notification { updateTiled(self.window); }
- (void)focusChanged:(NSNotification*)notification { updateWindow(self.window); }
@end

static char stateKey;

static TuxWindowState* stateOf(NSWindow* window) {
	return objc_getAssociatedObject(window, &stateKey);
}

template <typename F> static F replaceMethod(Class cls, SEL selector, F replacement, const char* types = nullptr) {
	Method method = class_getInstanceMethod(cls, selector);
	if (!method) {
		if (types) {
			class_addMethod(cls, selector, (IMP)replacement, types);
		}
		return nullptr;
	}
	IMP original = method_getImplementation(method);
	class_replaceMethod(cls, selector, (IMP)replacement, method_getTypeEncoding(method));
	return (F)original;
}

#pragma mark - Work area

// macOS knows about its own menu bar and Dock only. People who use a panel of another
// app tell the window manager Rectangle how much space that needs, so take the same.
static NSRect computeWorkAreaOf(NSScreen* screen) {
	NSRect area = screen.visibleFrame;
	static NSString* const rectangle = @"com.knollsoft.Rectangle";
	if (![NSWorkspace.sharedWorkspace URLForApplicationWithBundleIdentifier:rectangle]) {
		return area;
	}

	CFPreferencesAppSynchronize((__bridge CFStringRef)rectangle);
	auto number = [](NSString* key, double fallback) {
		id value = CFBridgingRelease(CFPreferencesCopyAppValue((__bridge CFStringRef)key, (__bridge CFStringRef)rectangle));
		return [value respondsToSelector:@selector(doubleValue)] ? [value doubleValue] : fallback;
	};

	const CGFloat notch = screen.safeAreaInsets.top;
	if (number(@"ignoreMenuBar", 0) == 1) {
		area.size.height = std::max(NSMaxY(area), NSMaxY(screen.frame) - notch) - NSMinY(area);
	}
	if (number(@"screenEdgeGapsOnMainScreenOnly", 0) != 0 && ![screen isEqual:NSScreen.screens.firstObject]) {
		return area;
	}

	const double left = number(@"screenEdgeGapLeft", 0), right = number(@"screenEdgeGapRight", 0), bottom = number(@"screenEdgeGapBottom", 0);
	double top = number(@"screenEdgeGapTop", 0);
	const double topNotch = number(@"screenEdgeGapTopNotch", -1);
	if (notch != 0 && topNotch >= 0) {
		top = topNotch;
	}

	const NSRect result = NSMakeRect(NSMinX(area) + left, NSMinY(area) + bottom, NSWidth(area) - left - right, NSHeight(area) - top - bottom);
	// Nonsense in the settings must not make windows unusable
	return NSWidth(result) >= NSWidth(area) / 4 && NSHeight(result) >= NSHeight(area) / 4 ? result : area;
}

// Windows ask while they move, and the settings are slow to read
static NSRect workAreaOf(NSScreen* screen) {
	static NSMutableDictionary<NSString*, NSValue*>* areas = [NSMutableDictionary new];
	static CFAbsoluteTime expires = 0;
	const CFAbsoluteTime now = CFAbsoluteTimeGetCurrent();
	if (now > expires) {
		[areas removeAllObjects];
		expires = now + 5;
	}
	NSString* key = [NSStringFromRect(screen.frame) stringByAppendingString:NSStringFromRect(screen.visibleFrame)];
	NSValue* area = areas[key];
	if (!area) {
		area = areas[key] = [NSValue valueWithRect:computeWorkAreaOf(screen)];
	}
	return area.rectValue;
}

#pragma mark - Corners and shadow

static NSDictionary* (*originalShadowParameters)(NSWindow*, SEL);

// The shadow and the outline of GTK 3 windows in Ubuntu 24.04
static NSDictionary* shadowParameters(NSWindow* self, SEL selector) {
	NSDictionary* original = originalShadowParameters(self, selector);
	TuxWindowState* state = stateOf(self);
	if (!original || !state) {
		return original;
	}

	NSMutableDictionary* result = [original mutableCopy];
	auto set = [&](NSString* key, double active, double inactive) {
		result[[NSString stringWithFormat:@"com.apple.WindowShadow%@Active", key]] = @(active);
		result[[NSString stringWithFormat:@"com.apple.WindowShadow%@Inactive", key]] = @(inactive);
	};

	double outline = state.dark ? 0.75 : 0.23, inactiveOutline = state.dark ? 0.75 : 0.18;
	if (state.maximized || state.fullscreen) {
		set(@"Density", 0, 0);
		outline = inactiveOutline = 0;
	} else if (state.tiled) {
		set(@"Density", 0, 0);
	} else {
		set(@"Density", 0.58, 0.255);
		set(@"Radius", 9.9, 7.2);
		set(@"VerticalOffset", 3, 2);
	}
	set(@"RimDensity", outline, inactiveOutline);
	set(@"RimRadius", self.backingScaleFactor + 0.5, self.backingScaleFactor + 0.5);
	set(@"RimStyleHard", 1, 1);
	set(@"RimStyleWhite", 0, 0);
	set(@"InnerRimDensity", 0, 0);
	return result;
}

static void updateWindow(NSWindow* window) {
	TuxWindowState* state = stateOf(window);
	if (!state) {
		return;
	}

	const BOOL square = state.maximized || state.fullscreen || state.tiled;
	NSView* view = window.contentView;
	view.wantsLayer = YES;
	view.layer.cornerRadius = square ? 0 : 12;
	view.layer.cornerCurve = kCACornerCurveCircular;
	view.layer.maskedCorners = view.isFlipped || view.layer.geometryFlipped
		? kCALayerMinXMinYCorner | kCALayerMaxXMinYCorner
		: kCALayerMinXMaxYCorner | kCALayerMaxXMaxYCorner;
	view.layer.masksToBounds = !square;

	// Else the corners show the color of the window
	window.opaque = NO;
	window.backgroundColor = NSColor.clearColor;

	// Like a full screen window on Linux, cover panels, but only while it has the focus
	window.level = state.fullscreen && window.keyWindow && NSApp.active ? NSStatusWindowLevel + 1 : NSNormalWindowLevel;

	SEL update = NSSelectorFromString(@"_setShadowParameters");
	if ([window respondsToSelector:update]) {
		((void (*)(id, SEL))objc_msgSend)(window, update);
	}
	[window invalidateShadow];
}

// Electron sets these again when the color theme changes
static void (*originalSetBackgroundColor)(NSWindow*, SEL, NSColor*);
static void setBackgroundColor(NSWindow* self, SEL selector, NSColor* color) {
	originalSetBackgroundColor(self, selector, stateOf(self) ? NSColor.clearColor : color);
}

static void (*originalSetOpaque)(NSWindow*, SEL, BOOL);
static void setOpaque(NSWindow* self, SEL selector, BOOL opaque) {
	originalSetOpaque(self, selector, opaque && !stateOf(self));
}

// Maximizing would resize the window step by step, which is slow with this much content
static NSTimeInterval animationResizeTime(NSWindow*, SEL, NSRect) {
	return 0;
}

// Something other than this app can move the window as well. If it fills a half or a
// quarter of the work area, it is tiled.
static void updateTiled(NSWindow* window) {
	TuxWindowState* state = stateOf(window);
	if (!state || !window.screen) {
		return;
	}
	const NSRect area = workAreaOf(window.screen), frame = window.frame;
	auto near = [](CGFloat a, CGFloat b) { return std::fabs(a - b) <= 2; };
	const bool left = near(NSMinX(frame), NSMinX(area)), right = near(NSMaxX(frame), NSMaxX(area));
	const bool top = near(NSMaxY(frame), NSMaxY(area)), bottom = near(NSMinY(frame), NSMinY(area));
	const bool half = near(NSWidth(frame), NSWidth(area) / 2), halfHeight = near(NSHeight(frame), NSHeight(area) / 2);
	const BOOL maximized = left && right && top && bottom;
	const BOOL tiled = !maximized && ((left && right && halfHeight && (top || bottom)) || (half && (left || right) && ((top && bottom) || (halfHeight && (top || bottom)))));
	if (maximized != state.maximized || tiled != state.tiled) {
		state.maximized = maximized;
		state.tiled = tiled;
		updateWindow(window);
	}
}

// The size of a maximized window, asked for by AppKit
static NSRect standardFrame(id, SEL, NSWindow* window, NSRect) {
	return workAreaOf(window.screen ?: NSScreen.mainScreen);
}

#pragma mark - Keyboard

static BOOL commandIsControl = YES;
static BOOL leftOptionIsAlt = YES, rightOptionIsAlt = YES;

static constexpr NSUInteger kLeftControl = 0x1, kLeftCommand = 0x8, kRightCommand = 0x10, kLeftOption = 0x20, kRightOption = 0x40, kRightControl = 0x2000;
enum { kKeyLeftCommand = 55, kKeyRightCommand = 54, kKeyLeftControl = 59, kKeyRightControl = 62, kKeyDelete = 51, kKeyForwardDelete = 117, kKeyHome = 115, kKeyEnd = 119, kKeyPageUp = 116, kKeyPageDown = 121, kKeyLeft = 123, kKeyRight = 124, kKeyDown = 125, kKeyUp = 126, kKeyInsert = 114 };

static BOOL optionIsAlt(NSEventModifierFlags flags) {
	if (!(flags & NSEventModifierFlagOption)) {
		return NO;
	}
	const BOOL left = flags & kLeftOption, right = flags & kRightOption;
	if (left || right) {
		return (left && leftOptionIsAlt) || (right && rightOptionIsAlt);
	}
	return leftOptionIsAlt; // not from a real keyboard
}

static NSEventModifierFlags controlForCommand(NSEventModifierFlags flags) {
	if (!(flags & NSEventModifierFlagCommand)) {
		return flags;
	}
	NSEventModifierFlags result = (flags & ~(NSEventModifierFlagCommand | kLeftCommand | kRightCommand)) | NSEventModifierFlagControl;
	if (flags & kLeftCommand) {
		result |= kLeftControl;
	}
	if (flags & kRightCommand) {
		result |= kRightControl;
	}
	return result;
}

// Home and End, which keyboard tools and Mac keyboards send as Command with an arrow
static int keyForCommandArrow(unsigned short key) {
	switch (key) {
		case kKeyLeft: return kKeyHome;
		case kKeyRight: return kKeyEnd;
		default: return -1;
	}
}

static NSEvent* keyEvent(NSEvent* event, NSEventModifierFlags flags, unsigned short keyCode) {
	const BOOL isFlags = event.type == NSEventTypeFlagsChanged;
	NSString *characters = @"", *plain = @"";
	if (!isFlags) {
		if (keyCode != event.keyCode) {
			const unichar function = keyCode == kKeyHome ? NSHomeFunctionKey : NSEndFunctionKey;
			characters = plain = [NSString stringWithCharacters:&function length:1];
		} else {
			// The character without Option, but with Shift. Control makes control characters, as it does on a keyboard
			characters = [event charactersByApplyingModifiers:flags & (NSEventModifierFlagShift | NSEventModifierFlagCapsLock | NSEventModifierFlagControl)] ?: @"";
			plain = event.charactersIgnoringModifiers ?: @"";
			if (flags & NSEventModifierFlagOption) {
				plain = [event charactersByApplyingModifiers:flags & NSEventModifierFlagShift] ?: plain;
			}
		}
	}
	// Control with Space makes a NUL. AppKit raises an exception when an event that was made with it gets into the queue
	if ([characters isEqual:@"\0"]) {
		characters = plain;
	}
	return [NSEvent keyEventWithType:event.type location:event.locationInWindow modifierFlags:flags timestamp:event.timestamp windowNumber:event.windowNumber context:nil
		characters:characters charactersIgnoringModifiers:plain isARepeat:isFlags ? NO : event.isARepeat keyCode:keyCode];
}

static NSEvent* translateMouse(NSEvent* event, NSEventModifierFlags flags) {
	if (event.type != NSEventTypeScrollWheel) {
		return [NSEvent mouseEventWithType:event.type location:event.locationInWindow modifierFlags:flags timestamp:event.timestamp windowNumber:event.windowNumber context:nil
			eventNumber:event.type == NSEventTypeMouseMoved ? 0 : event.eventNumber clickCount:event.type == NSEventTypeMouseMoved ? 0 : event.clickCount pressure:event.pressure] ?: event;
	}

	CGEventRef copy = event.CGEvent ? CGEventCreateCopy(event.CGEvent) : nullptr;
	if (!copy) {
		return event;
	}
	CGEventSetFlags(copy, (CGEventFlags)flags);
	NSEvent* result = [NSEvent eventWithCGEvent:copy];
	CFRelease(copy);
	// Not all of them survive, for example without a window
	return result && result.window == event.window && NSEqualPoints(result.locationInWindow, event.locationInWindow) ? result : event;
}

static NSEvent* translateEvent(NSEvent* event) {
	NSEventModifierFlags flags = event.modifierFlags;
	switch (event.type) {
		case NSEventTypeKeyDown:
		case NSEventTypeKeyUp: {
			unsigned short key = event.keyCode;
			if (commandIsControl && (flags & NSEventModifierFlagCommand)) {
				const int other = keyForCommandArrow(key);
				if (other >= 0 && !(flags & (NSEventModifierFlagControl | NSEventModifierFlagOption))) {
					flags &= ~(NSEventModifierFlagCommand | kLeftCommand | kRightCommand);
					key = other;
				} else {
					flags = controlForCommand(flags);
				}
			}
			if (flags != event.modifierFlags || key != event.keyCode || optionIsAlt(flags)) {
				return keyEvent(event, flags, key) ?: event;
			}
			return event;
		}
		case NSEventTypeFlagsChanged: {
			const unsigned short key = event.keyCode;
			if (!commandIsControl || (key != kKeyLeftCommand && key != kKeyRightCommand && !(flags & NSEventModifierFlagCommand))) {
				return event;
			}
			return keyEvent(event, controlForCommand(flags), key == kKeyLeftCommand ? kKeyLeftControl : key == kKeyRightCommand ? kKeyRightControl : key) ?: event;
		}
		case NSEventTypeLeftMouseDown:
		case NSEventTypeLeftMouseUp:
		case NSEventTypeLeftMouseDragged:
			// Chromium on macOS makes a context menu of Control and the left button, and sends no click.
			// It doesn't do that with Command, so use that. In the page it reads as Ctrl again, see
			// src/vs/base/browser/linuxDom.ts
			return flags & NSEventModifierFlagControl ? translateMouse(event, (flags & ~(NSEventModifierFlagControl | kLeftControl | kRightControl)) | NSEventModifierFlagCommand) : event;
		default:
			return commandIsControl && (flags & NSEventModifierFlagCommand) ? translateMouse(event, controlForCommand(flags)) : event;
	}
}

// What the keys of Linux do in a text field, as the commands of AppKit that Chromium knows.
// They only run if the page doesn't handle the key itself.
static SEL editingCommand(NSEvent* event, BOOL* known) {
	const NSEventModifierFlags flags = event.modifierFlags;
	const BOOL control = !!(flags & NSEventModifierFlagControl), shift = !!(flags & NSEventModifierFlagShift);
	*known = YES;

	switch (event.keyCode) {
		case kKeyHome:
			return control ? (shift ? @selector(moveToBeginningOfDocumentAndModifySelection:) : @selector(moveToBeginningOfDocument:))
				: (shift ? @selector(moveToBeginningOfLineAndModifySelection:) : @selector(moveToBeginningOfLine:));
		case kKeyEnd:
			return control ? (shift ? @selector(moveToEndOfDocumentAndModifySelection:) : @selector(moveToEndOfDocument:))
				: (shift ? @selector(moveToEndOfLineAndModifySelection:) : @selector(moveToEndOfLine:));
		case kKeyPageUp:
			return control ? nil : shift ? @selector(pageUpAndModifySelection:) : @selector(pageUp:);
		case kKeyPageDown:
			return control ? nil : shift ? @selector(pageDownAndModifySelection:) : @selector(pageDown:);
		case kKeyInsert:
			return control && !shift ? @selector(copy:) : shift && !control ? @selector(paste:) : nil;
		case kKeyForwardDelete:
			if (control) {
				return shift ? @selector(deleteToEndOfLine:) : @selector(deleteWordForward:);
			}
			if (shift) {
				return @selector(cut:);
			}
			break;
		case kKeyDelete:
			if (control) {
				return shift ? @selector(deleteToBeginningOfLine:) : @selector(deleteWordBackward:);
			}
			break;
		case kKeyLeft:
			if (control) {
				return shift ? @selector(moveWordLeftAndModifySelection:) : @selector(moveWordLeft:);
			}
			break;
		case kKeyRight:
			if (control) {
				return shift ? @selector(moveWordRightAndModifySelection:) : @selector(moveWordRight:);
			}
			break;
		case kKeyUp:
		case kKeyDown:
			if (control) {
				return nil;
			}
			break;
	}

	if (control) {
		// Letters in layouts without Latin ones, too
		NSString* letter = event.charactersIgnoringModifiers.lowercaseString;
		if (letter.length != 1 || [letter characterAtIndex:0] > 0x7f) {
			static NSDictionary<NSNumber*, NSString*>* const latin = @{ @0: @"a", @8: @"c", @7: @"x", @9: @"v", @6: @"z", @16: @"y" };
			letter = latin[@(event.keyCode)] ?: @"";
		}
		if ([letter isEqual:@"a"] && !shift) { return @selector(selectAll:); }
		if ([letter isEqual:@"c"] && !shift) { return @selector(copy:); }
		if ([letter isEqual:@"x"] && !shift) { return @selector(cut:); }
		if ([letter isEqual:@"v"]) { return shift ? NSSelectorFromString(@"pasteAndMatchStyle:") : @selector(paste:); }
		if ([letter isEqual:@"z"]) { return shift ? NSSelectorFromString(@"redo:") : NSSelectorFromString(@"undo:"); }
		if ([letter isEqual:@"y"] && !shift) { return NSSelectorFromString(@"redo:"); }
		// macOS has the shortcuts of Emacs in text fields, like Control-A, Control-E and Control-K. Linux doesn't
		return nil;
	}

	*known = NO;
	return nil;
}

static void (*originalInterpretKeyEvents)(NSView*, SEL, NSArray<NSEvent*>*);

static void interpretKeyEvents(NSView* self, SEL selector, NSArray<NSEvent*>* events) {
	NSEvent* event = events.count == 1 ? events.firstObject : nil;
	const BOOL composing = [self respondsToSelector:@selector(hasMarkedText)] && [(id<NSTextInputClient>)self hasMarkedText];
	if (event && event.type == NSEventTypeKeyDown && !composing) {
		if (event.modifierFlags & NSEventModifierFlagCommand) {
			return originalInterpretKeyEvents(self, selector, events);
		}
		if (optionIsAlt(event.modifierFlags)) {
			return; // no å, no dead keys, no moving by words
		}
		BOOL known;
		SEL command = editingCommand(event, &known);
		if (known) {
			if (command) {
				[self doCommandBySelector:command];
			}
			return;
		}
	}
	originalInterpretKeyEvents(self, selector, events);
}

#pragma mark - Drag and drop

// macOS turns Control into "make a link" and Option into "copy" during a drag. The app has
// the meaning of the keys on Linux, where Ctrl is copy.
static BOOL ignoreModifierKeys(id, SEL, NSDraggingSession*) {
	return YES;
}

#pragma mark - Tests

// The tests run while somebody uses the computer: no window comes to the front, and the app
// never becomes the active one.
static void orderBack(NSWindow* self, SEL, id) { [self orderBack:nil]; }
static void orderBackRegardless(NSWindow* self, SEL) { [self orderBack:nil]; }
static void stayInactive(id, SEL, BOOL) { }
static void stayInactiveNow(id, SEL) { }

static void setupTests(Class window) {
	if (!getenv("TUXEDIT_TEST_BACKGROUND")) {
		return;
	}
	NSApp.activationPolicy = NSApplicationActivationPolicyAccessory;
	replaceMethod(window, @selector(makeKeyAndOrderFront:), orderBack);
	replaceMethod(window, @selector(orderFront:), orderBack);
	replaceMethod(window, @selector(orderFrontRegardless), orderBackRegardless);
	replaceMethod(NSApp.class, @selector(activateIgnoringOtherApps:), stayInactive);
	replaceMethod(NSApp.class, @selector(activate), stayInactiveNow);
}

#pragma mark - Setup

static void setupClasses(NSWindow* window) {
	static dispatch_once_t once;
	dispatch_once(&once, ^{
		setupTests(window.class);
		originalShadowParameters = replaceMethod(window.class, NSSelectorFromString(@"shadowParameters"), shadowParameters);
		originalSetBackgroundColor = replaceMethod(window.class, @selector(setBackgroundColor:), setBackgroundColor);
		originalSetOpaque = replaceMethod(window.class, @selector(setOpaque:), setOpaque);
		replaceMethod(window.class, @selector(animationResizeTime:), animationResizeTime);

		if (Class view = NSClassFromString(@"RenderWidgetHostViewCocoa")) {
			originalInterpretKeyEvents = replaceMethod(view, @selector(interpretKeyEvents:), interpretKeyEvents);
		}
		if (Class source = NSClassFromString(@"WebContentsViewCocoa")) {
			replaceMethod(source, @selector(ignoreModifierKeysForDraggingSession:), ignoreModifierKeys, "c@:@");
		}

		const NSEventMask mask = NSEventMaskKeyDown | NSEventMaskKeyUp | NSEventMaskFlagsChanged | NSEventMaskLeftMouseDown | NSEventMaskLeftMouseUp | NSEventMaskLeftMouseDragged
			| NSEventMaskRightMouseDown | NSEventMaskRightMouseUp | NSEventMaskOtherMouseDown | NSEventMaskOtherMouseUp | NSEventMaskMouseMoved | NSEventMaskScrollWheel;
		[NSEvent addLocalMonitorForEventsMatchingMask:mask handler:^NSEvent*(NSEvent* event) { return translateEvent(event); }];
	});
}

#pragma mark - Module

static NSWindow* windowArgument(napi_env env, napi_value value) {
	void* data = nullptr;
	size_t length = 0;
	bool isBuffer = false;
	napi_is_buffer(env, value, &isBuffer);
	if (!isBuffer || napi_get_buffer_info(env, value, &data, &length) != napi_ok || length != sizeof(void*)) {
		return nil;
	}
	NSView* view = (__bridge NSView*)*(void**)data;
	return view.window;
}

static bool boolProperty(napi_env env, napi_value object, const char* name, bool fallback) {
	bool has = false, result = fallback;
	if (napi_has_named_property(env, object, name, &has) == napi_ok && has) {
		napi_value value;
		napi_get_named_property(env, object, name, &value);
		napi_get_value_bool(env, value, &result);
	}
	return result;
}

template <size_t N> static bool arguments(napi_env env, napi_callback_info info, napi_value (&values)[N]) {
	size_t count = N;
	return napi_get_cb_info(env, info, &count, values, nullptr, nullptr) == napi_ok && count >= N;
}

// decorate(handle, { dark })
static napi_value Decorate(napi_env env, napi_callback_info info) {
	napi_value args[2];
	NSWindow* window = arguments(env, info, args) ? windowArgument(env, args[0]) : nil;
	if (!window) {
		napi_throw_type_error(env, nullptr, "Expected a window and options");
		return nullptr;
	}

	setupClasses(window);
	TuxWindowState* state = stateOf(window);
	if (!state) {
		state = [TuxWindowState new];
		state.window = window;
		objc_setAssociatedObject(window, &stateKey, state, OBJC_ASSOCIATION_RETAIN);

		id delegate = window.delegate;
		if (delegate) {
			replaceMethod([delegate class], @selector(windowWillUseStandardFrame:defaultFrame:), standardFrame, "{CGRect={CGPoint=dd}{CGSize=dd}}@:@{CGRect={CGPoint=dd}{CGSize=dd}}");
		}

		// These end with the state, and that ends with the window
		NSNotificationCenter* center = NSNotificationCenter.defaultCenter;
		for (NSNotificationName name in @[NSWindowDidResizeNotification, NSWindowDidMoveNotification, NSWindowDidChangeScreenNotification]) {
			[center addObserver:state selector:@selector(frameChanged:) name:name object:window];
		}
		for (NSNotificationName name in @[NSWindowDidBecomeKeyNotification, NSWindowDidResignKeyNotification]) {
			[center addObserver:state selector:@selector(focusChanged:) name:name object:window];
		}
	}

	state.dark = boolProperty(env, args[1], "dark", state.dark);
	state.fullscreen = boolProperty(env, args[1], "fullscreen", state.fullscreen);
	updateTiled(window);
	updateWindow(window);
	return nullptr;
}

// getWorkArea(handle): the frame of a maximized window, in the coordinates of Electron
static napi_value GetWorkArea(napi_env env, napi_callback_info info) {
	napi_value args[1], result;
	NSWindow* window = arguments(env, info, args) ? windowArgument(env, args[0]) : nil;
	NSScreen* screen = window.screen ?: NSScreen.mainScreen;
	const NSRect area = workAreaOf(screen);
	const CGFloat height = NSMaxY(NSScreen.screens.firstObject.frame);
	napi_create_object(env, &result);
	auto set = [&](const char* name, double number) {
		napi_value value;
		napi_create_double(env, number, &value);
		napi_set_named_property(env, result, name, value);
	};
	set("x", NSMinX(area));
	set("y", height - NSMaxY(area));
	set("width", NSWidth(area));
	set("height", NSHeight(area));
	return result;
}

// setKeyboard({ commandIsControl, leftOptionIsAlt, rightOptionIsAlt })
static napi_value SetKeyboard(napi_env env, napi_callback_info info) {
	napi_value args[1];
	if (arguments(env, info, args)) {
		commandIsControl = boolProperty(env, args[0], "commandIsControl", commandIsControl);
		leftOptionIsAlt = boolProperty(env, args[0], "leftOptionIsAlt", leftOptionIsAlt);
		rightOptionIsAlt = boolProperty(env, args[0], "rightOptionIsAlt", rightOptionIsAlt);
	}
	return nullptr;
}

static napi_value Init(napi_env env, napi_value exports) {
	const napi_property_descriptor properties[] = {
		{ "decorate", nullptr, Decorate, nullptr, nullptr, nullptr, napi_enumerable, nullptr },
		{ "getWorkArea", nullptr, GetWorkArea, nullptr, nullptr, nullptr, napi_enumerable, nullptr },
		{ "setKeyboard", nullptr, SetKeyboard, nullptr, nullptr, nullptr, napi_enumerable, nullptr },
	};
	napi_define_properties(env, exports, sizeof(properties) / sizeof(*properties), properties);
	return exports;
}

NAPI_MODULE(linuxlike, Init)
