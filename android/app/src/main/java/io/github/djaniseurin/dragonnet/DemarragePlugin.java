package io.github.djaniseurin.dragonnet;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Appelé par le splash animé (src/screens/Splash.tsx) quand il est dessiné : retire l'œuf natif. */
@CapacitorPlugin(name = "Demarrage")
public class DemarragePlugin extends Plugin {

    @PluginMethod
    public void pret(PluginCall call) {
        ((MainActivity) getActivity()).retirerCalque();
        call.resolve();
    }
}
