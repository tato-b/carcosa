// For the tests only: gives a window real NSEvents, without moving the pointer or the focus of the
// person who uses the computer, and takes a picture of the window with its corners and shadow.

#import <AppKit/AppKit.h>
#import <objc/runtime.h>
#include <dlfcn.h>
#include <node_api.h>

static NSWindow* windowOf(napi_env env, napi_value handle) {
	void* data;
	size_t size;
	napi_get_buffer_info(env, handle, &data, &size);
	return (*(__unsafe_unretained NSView**)data).window;
}

template <size_t N> static void arguments(napi_env env, napi_callback_info info, napi_value (&values)[N]) {
	size_t count = N;
	napi_get_cb_info(env, info, &count, values, nullptr, nullptr);
}

static double number(napi_env env, napi_value value) {
	double result = 0;
	napi_get_value_double(env, value, &result);
	return result;
}

// key(handle, NSEventType, key code, modifier flags)
static napi_value key(napi_env env, napi_callback_info info) {
	napi_value a[4];
	arguments(env, info, a);
	NSWindow* window = windowOf(env, a[0]);
	NSEventType type = (NSEventType)number(env, a[1]);
	unsigned short code = (unsigned short)number(env, a[2]);
	NSEventModifierFlags flags = (NSEventModifierFlags)number(env, a[3]);

	NSString* characters = @"";
	NSString* unmodified = @"";
	if (type != NSEventTypeFlagsChanged) {
		CGEventRef event = CGEventCreateKeyboardEvent(NULL, code, type == NSEventTypeKeyDown);
		CGEventSetFlags(event, (CGEventFlags)flags);
		NSEvent* sample = [NSEvent eventWithCGEvent:event];
		characters = sample.characters ?: @"";
		unmodified = sample.charactersIgnoringModifiers ?: @"";
		CFRelease(event);
		if ([characters isEqual:@"\0"]) { // AppKit can't queue such an event. Real ones have another origin
			characters = unmodified;
		}
	}
	[NSApp postEvent:[NSEvent keyEventWithType:type location:NSZeroPoint modifierFlags:flags timestamp:NSProcessInfo.processInfo.systemUptime windowNumber:window.windowNumber context:nil characters:characters charactersIgnoringModifiers:unmodified isARepeat:NO keyCode:code] atStart:NO];
	return nullptr;
}

// mouse(handle, NSEventType, x, y, modifier flags, click count, button)
static napi_value mouse(napi_env env, napi_callback_info info) {
	napi_value a[7];
	arguments(env, info, a);
	NSWindow* window = windowOf(env, a[0]);
	NSEventType type = (NSEventType)number(env, a[1]);
	NSPoint point = NSMakePoint(number(env, a[2]), window.frame.size.height - number(env, a[3]));
	NSEvent* event = [NSEvent mouseEventWithType:type location:point modifierFlags:(NSEventModifierFlags)number(env, a[4]) timestamp:NSProcessInfo.processInfo.systemUptime windowNumber:window.windowNumber context:nil eventNumber:1 clickCount:(NSInteger)number(env, a[5]) pressure:1];
	int button = (int)number(env, a[6]);
	if (button) {
		CGEventRef copy = CGEventCreateCopy(event.CGEvent);
		CGEventSetIntegerValueField(copy, kCGMouseEventButtonNumber, button);
		event = [NSEvent eventWithCGEvent:copy];
		CFRelease(copy);
	}
	[NSApp postEvent:event atStart:NO];
	return nullptr;
}

// Makes the window the one with the focus inside the app, which stays in the background
static napi_value makeKey(napi_env env, napi_callback_info info) {
	napi_value a[1];
	arguments(env, info, a);
	[windowOf(env, a[0]) makeKeyWindow];
	return nullptr;
}

// capture(handle, file)
static napi_value capture(napi_env env, napi_callback_info info) {
	napi_value a[2];
	arguments(env, info, a);
	char path[2048];
	size_t length;
	napi_get_value_string_utf8(env, a[1], path, sizeof(path), &length);
	auto createImage = (CGImageRef(*)(CGRect, uint32_t, uint32_t, uint32_t))dlsym(RTLD_DEFAULT, "CGWindowListCreateImage");
	CGImageRef image = createImage ? createImage(CGRectNull, kCGWindowListOptionIncludingWindow, (uint32_t)windowOf(env, a[0]).windowNumber, 0) : nil;
	if (image) {
		[[[[NSBitmapImageRep alloc] initWithCGImage:image] representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:@(path) atomically:YES];
		CGImageRelease(image);
	}
	return nullptr;
}

// The clipboard of the app under test is not the one of the user
static void isolatePasteboard() {
	static NSPasteboard* own = [NSPasteboard pasteboardWithUniqueName];
	Method method = class_getClassMethod(NSPasteboard.class, @selector(generalPasteboard));
	method_setImplementation(method, imp_implementationWithBlock(^(id) { return own; }));
}

// AppKit ends the application on an exception without a word about it
static void explainExceptions() {
	Method method = class_getInstanceMethod(NSApplication.class, @selector(reportException:));
	auto original = (void (*)(id, SEL, NSException*))method_getImplementation(method);
	method_setImplementation(method, imp_implementationWithBlock(^(NSApplication* app, NSException* exception) {
		fprintf(stderr, "Exception: %s\n%s\n", exception.description.UTF8String, [exception.callStackSymbols componentsJoinedByString:@"\n"].UTF8String);
		original(app, @selector(reportException:), exception);
	}));
}

static napi_value init(napi_env env, napi_value exports) {
	isolatePasteboard();
	explainExceptions();
	napi_property_descriptor properties[] = {
		{ "key", nullptr, key, nullptr, nullptr, nullptr, napi_default, nullptr },
		{ "mouse", nullptr, mouse, nullptr, nullptr, nullptr, napi_default, nullptr },
		{ "makeKey", nullptr, makeKey, nullptr, nullptr, nullptr, napi_default, nullptr },
		{ "capture", nullptr, capture, nullptr, nullptr, nullptr, napi_default, nullptr }
	};
	napi_define_properties(env, exports, 4, properties);
	return exports;
}

NAPI_MODULE(probe, init)
