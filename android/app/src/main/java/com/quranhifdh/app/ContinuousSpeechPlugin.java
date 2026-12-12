package com.quranhifdh.app;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/**
 * تعرّف صوتي متّصل مُخصّص لتسميع المقاطع الطويلة (تسميع المقطع كاملًا).
 *
 * لماذا plugin خاص بدل @capacitor-community/speech-recognition؟
 * لأن محرّك التعرّف في أندرويد يُنهي المقطع عند أول سكتة (نهاية الآية)، ويحتاج المُعرِّف
 * الافتراضي إلى إعادة تشغيل كاملة تُفوّت بداية الآية التالية. هنا نضبط مُهَل السكتة
 * (EXTRA_SPEECH_INPUT_*_SILENCE_LENGTH_MILLIS) لتكون أطول بكثير، فيبقى الاستماع متّصلًا
 * عبر سكتات الوقف بين الآيات، ونُعيد التشغيل داخليًا فورًا عند أي توقّف غير متوقّع
 * مع تجميع النص في نص تراكمي واحد.
 */
@CapacitorPlugin(
    name = "ContinuousSpeech",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = ContinuousSpeechPlugin.SPEECH_ALIAS)
    }
)
public class ContinuousSpeechPlugin extends Plugin {

    static final String SPEECH_ALIAS = "speechRecognition";

    private static final String PARTIAL_EVENT = "partialResults";
    private static final String LISTENING_EVENT = "listeningState";
    private static final String ERROR_EVENT = "speechError";

    private static final String DEFAULT_LANGUAGE = "ar-SA";
    /** مدّة السكتة المسموحة قبل إنهاء المقطع (٥ ثوانٍ) لتفادي تقطيع التسميع عند الوقف. */
    private static final long DEFAULT_SILENCE_MS = 5000L;
    /** أقلّ مدّة للمقطع قبل السماح بإنهائه. */
    private static final long MIN_UTTERANCE_MS = 1200L;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final Runnable restartTask = this::beginListening;

    private SpeechRecognizer recognizer;
    private boolean sessionActive = false;
    private String language = DEFAULT_LANGUAGE;
    private long silenceMs = DEFAULT_SILENCE_MS;
    /** النص المثبَّت من المقاطع المنتهية داخل الجلسة. */
    private String committedText = "";
    /** نص المقطع الجاري حاليًا. */
    private String currentText = "";

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState(SPEECH_ALIAS) != PermissionState.GRANTED) {
            requestPermissionForAlias(SPEECH_ALIAS, call, "speechPermissionCallback");
            return;
        }
        beginSession(call);
    }

    @PermissionCallback
    private void speechPermissionCallback(PluginCall call) {
        if (getPermissionState(SPEECH_ALIAS) != PermissionState.GRANTED) {
            call.reject("permission-denied");
            return;
        }
        beginSession(call);
    }

    private void beginSession(PluginCall call) {
        if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
            call.reject("speech-not-available");
            return;
        }
        String requestedLanguage = call.getString("language");
        if (requestedLanguage != null && !requestedLanguage.isEmpty()) {
            language = requestedLanguage;
        }
        Double requestedSilence = call.getDouble("silenceMs");
        silenceMs = requestedSilence == null ? DEFAULT_SILENCE_MS : requestedSilence.longValue();

        committedText = "";
        currentText = "";
        sessionActive = true;
        mainHandler.removeCallbacks(restartTask);
        beginListening();
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        sessionActive = false;
        mainHandler.removeCallbacks(restartTask);
        releaseRecognizer();
        committedText = "";
        currentText = "";
        notifyListening("stopped");
        call.resolve();
    }

    @PluginMethod
    public void isListening(PluginCall call) {
        JSObject result = new JSObject();
        result.put("listening", sessionActive);
        call.resolve(result);
    }

    /**
     * يبدأ الاستماع (يُشغَّل على الخيط الرئيسي دائمًا).
     *
     * الأهم: يُعاد استخدام نفس المُعرّف بين المقاطع بدل إنشائه من جديد. إنشاء مُعرّف
     * جديد يستغرق مئات الميلي ثانية تُفوّت بداية الآية التالية؛ أمّا إعادة الاستماع على
     * المُعرّف القائم فتفتح الميكروفون فورًا بلا فجوة محسوسة.
     */
    private void beginListening() {
        mainHandler.post(() -> {
            if (!sessionActive) return;
            ensureRecognizer();
            if (recognizer == null) {
                emitError("speech-start-failed");
                return;
            }
            try {
                recognizer.startListening(buildIntent());
                notifyListening("started");
                return;
            } catch (Exception ignored) {
                // قد يكون المُعرّف في حالة غير صالحة؛ نُعيد إنشاءه مرة واحدة ثم نحاول ثانيةً.
                releaseRecognizer();
            }
            ensureRecognizer();
            if (recognizer == null) {
                emitError("speech-start-failed");
                return;
            }
            try {
                recognizer.startListening(buildIntent());
                notifyListening("started");
            } catch (Exception error) {
                emitError("speech-start-failed");
            }
        });
    }

    /** يُنشئ المُعرّف فقط إن لم يكن موجودًا، ويحافظ عليه بين المقاطع. */
    private void ensureRecognizer() {
        if (recognizer != null) return;
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new Listener());
        } catch (Exception error) {
            recognizer = null;
        }
    }

    private Intent buildIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        intent.putExtra("android.speech.extra.DICTATION_MODE", true);
        // المفتاح الأساسي: إطالة السكتات المسموحة حتى لا يُنهى المقطع عند الوقف بين الآيات.
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, silenceMs);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, silenceMs);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, MIN_UTTERANCE_MS);
        return intent;
    }

    /** يُحرّر المُعرّف الحالي دون إطلاق أي نداء (نُلغي المستمع أولًا). */
    private void releaseRecognizer() {
        SpeechRecognizer current = recognizer;
        recognizer = null;
        if (current == null) return;
        try {
            current.setRecognitionListener(null);
        } catch (Exception ignored) {
            // تجاهل: قد لا يدعم المحرّك إزالة المستمع.
        }
        try {
            current.cancel();
        } catch (Exception ignored) {
            // تجاهل.
        }
        try {
            current.destroy();
        } catch (Exception ignored) {
            // تجاهل.
        }
    }

    /** يُعيد تشغيل الاستماع بعد مهلة قصيرة جدًا لإكمال التسميع بلا فجوة محسوسة. */
    private void restartSoon(long delayMs) {
        mainHandler.removeCallbacks(restartTask);
        if (!sessionActive) return;
        if (delayMs <= 0) beginListening();
        else mainHandler.postDelayed(restartTask, delayMs);
    }

    private void emitPartial() {
        String text = combine(committedText, currentText);
        if (text.isEmpty()) return;
        JSArray matches = new JSArray();
        matches.put(text);
        JSObject payload = new JSObject();
        payload.put("matches", matches);
        notifyListeners(PARTIAL_EVENT, payload);
    }

    private void emitError(String message) {
        JSObject payload = new JSObject();
        payload.put("message", message);
        notifyListeners(ERROR_EVENT, payload);
    }

    private void notifyListening(String status) {
        JSObject payload = new JSObject();
        payload.put("status", status);
        notifyListeners(LISTENING_EVENT, payload);
    }

    private static String combine(String first, String second) {
        return (first + " " + second).replaceAll("\\s+", " ").trim();
    }

    private static String firstMatch(Bundle results) {
        if (results == null) return null;
        java.util.ArrayList<String> matches = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) return null;
        return matches.get(0);
    }

    private class Listener implements RecognitionListener {

        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onEvent(int eventType, Bundle params) {}

        @Override
        public void onPartialResults(Bundle partialResults) {
            if (!sessionActive) return;
            String text = firstMatch(partialResults);
            if (text == null) return;
            currentText = text;
            emitPartial();
        }

        @Override
        public void onResults(Bundle results) {
            if (!sessionActive) return;
            String text = firstMatch(results);
            if (text != null && !text.trim().isEmpty()) {
                committedText = combine(committedText, text);
                currentText = "";
                emitPartial();
            }
            // انتهى المقطع بعد سكتة طويلة: نُكمل الاستماع مباشرة لإكمال التسميع.
            restartSoon(0);
        }

        @Override
        public void onError(int error) {
            if (!sessionActive) return;
            switch (error) {
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    sessionActive = false;
                    emitError("permission-denied");
                    notifyListening("stopped");
                    return;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY:
                    restartSoon(300);
                    return;
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                default:
                    // سكتة طويلة أو عدم تطابق: نُعيد الاستماع فورًا لتفادي تفويت التلاوة.
                    restartSoon(0);
            }
        }
    }
}
