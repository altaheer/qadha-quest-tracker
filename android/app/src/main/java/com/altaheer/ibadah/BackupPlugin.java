package com.altaheer.ibadah;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "IbadahBackup")
public class BackupPlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename");
        if (filename == null || !filename.matches("[a-zA-Z0-9._-]+\\.json") || call.getString("contents") == null) {
            call.reject("Invalid backup");
            return;
        }
        Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        picker.addCategory(Intent.CATEGORY_OPENABLE);
        picker.setType("application/json");
        picker.putExtra(Intent.EXTRA_TITLE, filename);
        try {
            startActivityForResult(call, picker, "onDocumentSelected");
        } catch (RuntimeException error) {
            call.reject("Unable to open the file picker");
        }
    }

    @ActivityCallback
    private void onDocumentSelected(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() == Activity.RESULT_CANCELED) {
            call.resolve(new JSObject().put("status", "cancelled"));
            return;
        }
        Intent data = result.getData();
        Uri uri = data == null ? null : data.getData();
        String contents = call.getString("contents");
        if (result.getResultCode() != Activity.RESULT_OK || uri == null
                || !"content".equals(uri.getScheme()) || contents == null) {
            call.reject("No valid backup destination");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new IOException("Destination unavailable");
                out.write(contents.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException error) {
                call.reject("Unable to write the backup");
                return;
            }
            call.resolve(new JSObject().put("status", "saved"));
        });
    }
}
