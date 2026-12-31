package app.eventradar.mobile;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Has to run before super.onCreate, which replaces the launch theme.
        SplashScreen.installSplashScreen(this);
        registerPlugin(AppUpdatePlugin.class);
        registerPlugin(EventImportPlugin.class);
        registerPlugin(PrivateStorePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
