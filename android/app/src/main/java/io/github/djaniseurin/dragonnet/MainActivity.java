package io.github.djaniseurin.dragonnet;

import android.content.Context;
import android.graphics.Color;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.SystemBarStyle;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

/**
 * Démarrage sans saut ni trou, sur Android 12 et plus :
 * 1. Android montre son écran de démarrage (l'œuf sur fond bleu, res/values-v31/styles.xml).
 * 2. Dès la première image de l'application, un calque natif montre le même œuf, au même endroit de l'écran,
 *    par-dessus la vue web. Celle-ci se dessine dessous, sans être vue.
 * 3. Quand le splash animé est dessiné, la page appelle Demarrage.pret() : le calque disparaît d'un coup,
 *    et l'œuf animé est exactement là où était l'œuf du calque.
 */
public class MainActivity extends BridgeActivity {

    /** Au cas où la page n'appellerait jamais pret() : le calque part quand même. */
    private static final long SECURITE_MS = 4000;
    /** Taille de l'image de l'œuf : à cette taille, il est aussi grand que celui du splash animé (mesuré sur téléphone). */
    private static final int TAILLE_OEUF_DP = 286;

    private View calque;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(DemarragePlugin.class);
        // Barres du système transparentes, sans voile sombre : le bleu du démarrage va jusqu'aux bords.
        EdgeToEdge.enable(
            this,
            SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT),
            SystemBarStyle.auto(Color.TRANSPARENT, Color.TRANSPARENT)
        );
        super.onCreate(savedInstanceState);
        // Fond bleu sous tout : jamais de bande noire derrière les barres du système pendant le démarrage.
        getWindow().setBackgroundDrawableResource(R.color.dragonnet_bleu);

        // Pas de barre de défilement blanche à droite quand on fait défiler un écran.
        WebView web = getBridge().getWebView();
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            calque = new Calque(this);
            ((ViewGroup) web.getParent()).addView(
                calque,
                new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            );
            new Handler(Looper.getMainLooper()).postDelayed(this::retirerCalque, SECURITE_MS);
        }
    }

    void retirerCalque() {
        runOnUiThread(() -> {
            if (calque == null) return;
            ((ViewGroup) calque.getParent()).removeView(calque);
            calque = null;
        });
    }

    /** Fond bleu et œuf centré sur l'écran entier, même si le calque lui-même n'occupe pas encore tout l'écran. */
    private static class Calque extends View {

        private final Drawable oeuf;
        private final int[] position = new int[2];

        Calque(Context context) {
            super(context);
            oeuf = ContextCompat.getDrawable(context, R.drawable.splash_oeuf);
            setClickable(true);
        }

        @Override
        protected void onLayout(boolean changed, int left, int top, int right, int bottom) {
            super.onLayout(changed, left, top, right, bottom);
            invalidate();
        }

        @Override
        protected void onDraw(Canvas canvas) {
            canvas.drawColor(ContextCompat.getColor(getContext(), R.color.dragonnet_bleu));
            getLocationOnScreen(position);
            Rect ecran = ((BridgeActivity) getContext()).getWindowManager().getCurrentWindowMetrics().getBounds();
            int taille = Math.round(TAILLE_OEUF_DP * getResources().getDisplayMetrics().density);
            int x = ecran.width() / 2 - position[0];
            int y = ecran.height() / 2 - position[1];
            oeuf.setBounds(x - taille / 2, y - taille / 2, x + taille / 2, y + taille / 2);
            oeuf.draw(canvas);
            // La position peut encore changer pendant le démarrage : on revérifie à l'image suivante.
            postInvalidateOnAnimation();
        }
    }
}
