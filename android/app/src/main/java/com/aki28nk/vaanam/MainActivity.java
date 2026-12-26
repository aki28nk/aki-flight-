package com.aki28nk.vaanam;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import com.aki28nk.vaanam.nativebridge.VaanamNativePlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(VaanamNativePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
