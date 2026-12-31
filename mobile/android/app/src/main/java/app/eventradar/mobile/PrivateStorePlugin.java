package app.eventradar.mobile;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Keeps the sign-in, and what only a team may see, in a file of its own. The backup rules in res/xml
 * leave this file out, so neither ends up in someone's Google backup. The person's own dates are in
 * the file of the Preferences plugin, which is still backed up.
 */
@CapacitorPlugin(name = "PrivateStore")
public class PrivateStorePlugin extends Plugin {

    /** Also named in res/xml/backup_rules.xml and res/xml/data_extraction_rules.xml. */
    private static final String FILE = "event_radar_private";

    private SharedPreferences store() {
        return getContext().getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    @PluginMethod
    public void get(PluginCall call) {
        JSObject result = new JSObject();
        result.put("value", store().getString(call.getString("key", ""), null));
        call.resolve(result);
    }

    @PluginMethod
    public void set(PluginCall call) {
        boolean saved = store().edit().putString(call.getString("key", ""), call.getString("value")).commit();
        if (saved) call.resolve();
        else call.reject("The phone could not save it");
    }

    @PluginMethod
    public void remove(PluginCall call) {
        store().edit().remove(call.getString("key", "")).commit();
        call.resolve();
    }
}
