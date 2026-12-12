package com.quranhifdh.app;

import android.os.Bundle;
import android.webkit.WebView;

import androidx.activity.OnBackPressedCallback;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // يُسجَّل قبل super.onCreate() حتى يتعرّف عليه الجسر عند الإقلاع.
        registerPlugin(ContinuousSpeechPlugin.class);
        super.onCreate(savedInstanceState);

        // لا يمكن الاعتماد على onBackPressed(): فمن Android 16 (targetSdk 36) صار
        // زر الرجوع يمرّ عبر OnBackPressedDispatcher بسبب «الرجوع التنبّؤي».
        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = bridge != null ? bridge.getWebView() : null;

                    // النافذة المنبثقة المفتوحة تُضيف مدخلًا في سجل التصفّح للـWebView،
                    // فالرجوع إليه يُطلق popstate في الويب فتُغلق النافذة.
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }

                    // لا شيء لإغلاقه داخل التطبيق: نُعيد السلوك الافتراضي (الخروج من التطبيق).
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        );
    }
}
