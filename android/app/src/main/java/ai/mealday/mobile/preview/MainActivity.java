package ai.mealday.mobile.preview;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.widget.Toast;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;
import java.util.Collections;

public final class MainActivity extends Activity {
    private static final Uri SITE = Uri.parse("https://mealday.onrender.com/");
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean bound, launched;
    private final Runnable fallback = new Runnable() { @Override public void run() { launch(null); } };
    private final CustomTabsServiceConnection service = new CustomTabsServiceConnection() {
        @Override public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient client) {
            if (launched || isDestroyed()) return;
            try {
                client.warmup(0L);
                launch(client.newSession(null));
            } catch (RuntimeException e) { launch(null); }
        }
        @Override public void onServiceDisconnected(ComponentName name) { launch(null); }
    };
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        try {
            String browser = CustomTabsClient.getPackageName(this, Collections.singletonList("com.android.chrome"));
            if (browser != null) bound = CustomTabsClient.bindCustomTabsService(this, browser, service);
        } catch (RuntimeException ignored) { bound = false; }
        if (bound) ui.postDelayed(fallback, 2000);
        else launch(null);
    }
    private void launch(CustomTabsSession session) {
        if (launched || isDestroyed() || isFinishing()) return;
        ui.removeCallbacks(fallback);
        launched = true;
        if (session != null) {
            try {
                new TrustedWebActivityIntentBuilder(SITE).setDefaultColorSchemeParams(new androidx.browser.customtabs.CustomTabColorSchemeParams.Builder().setToolbarColor(0xffef452f).build())
                    .build(session).launchTrustedWebActivity(this);
                finish();
                return;
            } catch (RuntimeException ignored) { }
        }
        try { startActivity(new Intent(Intent.ACTION_VIEW, SITE).addCategory(Intent.CATEGORY_BROWSABLE)); }
        catch (RuntimeException e) { Toast.makeText(this, "Install or enable a browser to open Mealday.", Toast.LENGTH_LONG).show(); }
        finish();
    }
    @Override protected void onDestroy() {
        ui.removeCallbacks(fallback);
        if (bound) unbindService(service);
        super.onDestroy();
    }
}
