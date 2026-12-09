package com.ferrox.app;

import android.app.Application;

/** Inicia Firebase al arrancar el proceso, para que los avisos lleguen aunque la app esté cerrada. */
public class FerroxApp extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        MainActivity.initFirebase(this);
    }
}
