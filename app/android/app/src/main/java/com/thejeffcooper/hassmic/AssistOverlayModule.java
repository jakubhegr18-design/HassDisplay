package com.thejeffcooper.hassmic;

import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.LinearLayout;
import android.widget.TextView;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;

/**
 * Floating assist card shown above other apps. The React Native
 * ListeningOverlay only lives inside MainActivity; this native window keeps
 * the same transcript/response card visible while the user is in another app.
 */
public class AssistOverlayModule extends ReactContextBaseJavaModule {
  public static final String EVENT_DISMISS = "hassdisplay-assist-overlay-dismiss";
  private static final String TAG = "AssistOverlay";

  private final ReactApplicationContext context;
  private final WindowManager windowManager;

  private View overlayView;
  private TextView titleView;
  private TextView wakeWordView;
  private View transcriptDivider;
  private LinearLayout transcriptBlock;
  private TextView transcriptView;
  private View responseDivider;
  private LinearLayout responseBlock;
  private TextView responseView;
  private boolean shown = false;

  public AssistOverlayModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.context = reactContext;
    this.windowManager =
        (WindowManager) reactContext.getSystemService(Context.WINDOW_SERVICE);
  }

  @Override
  public String getName() {
    return "AssistOverlay";
  }

  private boolean canDrawOverlays() {
    return Build.VERSION.SDK_INT < Build.VERSION_CODES.M
        || Settings.canDrawOverlays(context);
  }

  @ReactMethod
  public void canDraw(Promise promise) {
    promise.resolve(canDrawOverlays());
  }

  @ReactMethod
  public void openSettings(Promise promise) {
    try {
      Intent intent =
          new Intent(
              Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
              Uri.parse("package:" + context.getPackageName()));
      intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
      context.startActivity(intent);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("OVERLAY_SETTINGS", e.getMessage());
    }
  }

  @ReactMethod
  public void show(String wakeWord, String transcript, String response) {
    if (!canDrawOverlays()) {
      return;
    }
    context.runOnUiQueueThread(
        () -> {
          try {
            if (overlayView == null) {
              buildOverlay();
            }
            updateOverlay(wakeWord, transcript, response);
            if (!shown && windowManager != null) {
              windowManager.addView(overlayView, layoutParams());
              shown = true;
            }
          } catch (Exception e) {
            Log.w(TAG, "Unable to show overlay: " + e.getMessage());
          }
        });
  }

  @ReactMethod
  public void hide() {
    context.runOnUiQueueThread(this::removeOverlay);
  }

  private void removeOverlay() {
    if (shown && overlayView != null && overlayView.getParent() != null && windowManager != null) {
      try {
        windowManager.removeView(overlayView);
      } catch (Exception e) {
        Log.w(TAG, "Unable to remove overlay: " + e.getMessage());
      }
    }
    shown = false;
  }

  private void emitDismiss() {
    try {
      context
          .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
          .emit(EVENT_DISMISS, null);
    } catch (Exception e) {
      Log.w(TAG, "Unable to emit dismiss event: " + e.getMessage());
    }
  }

  private int dp(int value) {
    return Math.round(
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP, value, context.getResources().getDisplayMetrics()));
  }

  private TextView label(String text) {
    TextView view = new TextView(context);
    view.setText(text);
    view.setTextColor(Color.parseColor("#78A8D8"));
    view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
    view.setTypeface(null, Typeface.BOLD);
    return view;
  }

  private View divider() {
    View view = new View(context);
    view.setBackgroundColor(Color.parseColor("#29425F"));
    LinearLayout.LayoutParams params =
        new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1));
    params.topMargin = dp(12);
    return view;
  }

  @SuppressWarnings("deprecation")
  private WindowManager.LayoutParams layoutParams() {
    int type =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
            : WindowManager.LayoutParams.TYPE_PHONE;
    int screenWidth = context.getResources().getDisplayMetrics().widthPixels;
    int width = Math.min(screenWidth - dp(48), dp(600));
    WindowManager.LayoutParams params =
        new WindowManager.LayoutParams(
            width,
            WindowManager.LayoutParams.WRAP_CONTENT,
            type,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                | WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT);
    params.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
    params.y = dp(52);
    return params;
  }

  private void buildOverlay() {
    LinearLayout root = new LinearLayout(context);
    root.setOrientation(LinearLayout.VERTICAL);

    GradientDrawable background = new GradientDrawable();
    background.setColor(Color.parseColor("#F20F2135"));
    background.setStroke(dp(1), Color.parseColor("#2B4A6B"));
    background.setCornerRadius(dp(20));
    root.setBackground(background);
    root.setPadding(dp(16), dp(14), dp(16), dp(12));
    root.setOnClickListener(
        v -> {
          emitDismiss();
          removeOverlay();
        });

    LinearLayout header = new LinearLayout(context);
    header.setOrientation(LinearLayout.HORIZONTAL);
    header.setGravity(Gravity.CENTER_VERTICAL);

    TextView avatar = new TextView(context);
    avatar.setText("HD");
    avatar.setTextColor(Color.WHITE);
    avatar.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
    avatar.setTypeface(null, Typeface.BOLD);
    avatar.setGravity(Gravity.CENTER);
    GradientDrawable avatarBackground = new GradientDrawable();
    avatarBackground.setColor(Color.parseColor("#2F81F7"));
    avatarBackground.setCornerRadius(dp(10));
    avatar.setBackground(avatarBackground);
    LinearLayout.LayoutParams avatarParams = new LinearLayout.LayoutParams(dp(32), dp(32));
    avatarParams.setMarginEnd(dp(10));
    header.addView(avatar, avatarParams);

    LinearLayout headerText = new LinearLayout(context);
    headerText.setOrientation(LinearLayout.VERTICAL);

    LinearLayout titleRow = new LinearLayout(context);
    titleRow.setOrientation(LinearLayout.HORIZONTAL);
    titleRow.setGravity(Gravity.CENTER_VERTICAL);

    View dot = new View(context);
    GradientDrawable dotBackground = new GradientDrawable();
    dotBackground.setColor(Color.parseColor("#66E0A3"));
    dotBackground.setShape(GradientDrawable.OVAL);
    dot.setBackground(dotBackground);
    LinearLayout.LayoutParams dotParams = new LinearLayout.LayoutParams(dp(8), dp(8));
    dotParams.setMarginEnd(dp(8));
    titleRow.addView(dot, dotParams);

    titleView = new TextView(context);
    titleView.setText("Listening…");
    titleView.setTextColor(Color.WHITE);
    titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
    titleView.setTypeface(null, Typeface.BOLD);
    titleRow.addView(
        titleView,
        new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
    headerText.addView(titleRow);

    wakeWordView = new TextView(context);
    wakeWordView.setTextColor(Color.parseColor("#9FC7E8"));
    wakeWordView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11);
    LinearLayout.LayoutParams wakeParams =
        new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    wakeParams.topMargin = dp(2);
    headerText.addView(wakeWordView, wakeParams);

    header.addView(
        headerText,
        new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
    root.addView(header);

    transcriptDivider = divider();
    root.addView(transcriptDivider);

    transcriptBlock = new LinearLayout(context);
    transcriptBlock.setOrientation(LinearLayout.VERTICAL);
    transcriptBlock.addView(label("YOU SAID"));
    transcriptView = new TextView(context);
    transcriptView.setTextColor(Color.WHITE);
    transcriptView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
    transcriptView.setTypeface(null, Typeface.BOLD);
    transcriptBlock.addView(transcriptView);
    root.addView(transcriptBlock);

    responseDivider = divider();
    root.addView(responseDivider);

    responseBlock = new LinearLayout(context);
    responseBlock.setOrientation(LinearLayout.VERTICAL);
    responseBlock.addView(label("ASSISTANT"));
    responseView = new TextView(context);
    responseView.setTextColor(Color.parseColor("#D7ECFF"));
    responseView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
    responseBlock.addView(responseView);
    root.addView(responseBlock);

    TextView hint = new TextView(context);
    hint.setText("Tap to dismiss");
    hint.setTextColor(Color.parseColor("#66809E"));
    hint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10);
    hint.setGravity(Gravity.END);
    LinearLayout.LayoutParams hintParams =
        new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    hintParams.topMargin = dp(10);
    root.addView(hint, hintParams);

    overlayView = root;
  }

  private void updateOverlay(String wakeWord, String transcript, String response) {
    String wake = wakeWord == null ? "" : wakeWord.trim();
    String spoken = transcript == null ? "" : transcript.trim();
    String answer = response == null ? "" : response.trim();
    boolean hasSpoken = !spoken.isEmpty();
    boolean hasAnswer = !answer.isEmpty();

    String title = hasAnswer ? "Assistant" : hasSpoken ? "You said" : "Listening…";
    titleView.setText(title);
    titleView.setContentDescription(title);

    boolean showWake =
        !hasSpoken && !hasAnswer && !wake.isEmpty() && !"none".equals(wake);
    wakeWordView.setText(wake);
    wakeWordView.setContentDescription(wake);
    wakeWordView.setVisibility(showWake ? View.VISIBLE : View.GONE);

    transcriptView.setText(spoken);
    transcriptView.setContentDescription(spoken);
    transcriptDivider.setVisibility(hasSpoken ? View.VISIBLE : View.GONE);
    transcriptBlock.setVisibility(hasSpoken ? View.VISIBLE : View.GONE);

    responseView.setText(answer);
    responseView.setContentDescription(answer);
    responseDivider.setVisibility(hasAnswer ? View.VISIBLE : View.GONE);
    responseBlock.setVisibility(hasAnswer ? View.VISIBLE : View.GONE);
  }
}
