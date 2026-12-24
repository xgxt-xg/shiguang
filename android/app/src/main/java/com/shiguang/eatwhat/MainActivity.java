package com.shiguang.eatwhat;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import java.io.File;
import java.util.concurrent.TimeUnit;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Receivers may still read a shared URI after the chooser returns.
        File directory = new File(getCacheDir(), "exports");
        new Thread(() -> {
            File[] files = directory.listFiles();
            if (files == null) return;
            long cutoff = System.currentTimeMillis() - TimeUnit.DAYS.toMillis(1);
            for (File file : files) {
                if (file.isFile() && file.lastModified() < cutoff) file.delete();
            }
        }, "expire-shared-files").start();
    }
}
