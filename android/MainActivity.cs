using Android.App;
using Android.Content.PM;
using Android.Graphics;
using Android.OS;
using Android.Views;
using Android.Webkit;
using System.Runtime.Versioning;

namespace BocageTactics
{
    // The whole app: the game's web page, full screen and held sideways
    [Activity(Label = "Bocage Tactics", MainLauncher = true, Exported = true, Icon = "@drawable/icon",
        Theme = "@android:style/Theme.Material.NoActionBar", ScreenOrientation = ScreenOrientation.SensorLandscape,
        ConfigurationChanges = ConfigChanges.Orientation | ConfigChanges.ScreenSize | ConfigChanges.ScreenLayout | ConfigChanges.KeyboardHidden)]
    public class MainActivity : Activity
    {
        // The game's page, served from inside the app (see GameFiles)
        const string StartPage = GameFiles.Origin + "index.html";

        // The view the game runs in
        WebView gameView;

        protected override void OnCreate(Bundle savedInstanceState)
        {
            base.OnCreate(savedInstanceState);

            // The page fills the screen
            SetContentView(Resource.Layout.Main);
            gameView = FindViewById<WebView>(Resource.Id.GameView);

            // Android 15+ always draws apps edge-to-edge, so keep the game clear of the status and navigation bars
            if (System.OperatingSystem.IsAndroidVersionAtLeast(35))
            {
                FindViewById(Android.Resource.Id.Content).SetOnApplyWindowInsetsListener(new SystemBarsPadding());
            }

            // The game's files come from inside the app; nothing is fetched from the internet
            gameView.SetWebViewClient(new GameFiles(Assets));

            // The game is JavaScript and keeps the battle being fought in local storage
            gameView.Settings.JavaScriptEnabled = true;
            gameView.Settings.DomStorageEnabled = true;

            // The computer's shots start from the game's clock, not from a tap, so sounds mustn't wait for a tap
            gameView.Settings.MediaPlaybackRequiresUserGesture = false;

            // No zooming the page itself: pinching zooms the game's own view
            gameView.Settings.SetSupportZoom(false);

            // The computer's go can be long with nobody touching the screen: don't let the phone sleep
            Window.AddFlags(WindowManagerFlags.KeepScreenOn);

            // Open the game, then go full screen
            gameView.LoadUrl(StartPage);
            HideSystemBars();
        }

        // Leaving the app hides the page and stops its clock; coming back carries on. If Android closes the app
        // meanwhile, New game offers Carry on (js/save.js)
        protected override void OnPause()
        {
            gameView?.OnPause();
            base.OnPause();
        }

        protected override void OnResume()
        {
            base.OnResume();
            gameView?.OnResume();
        }

        // Full screen: the status and navigation bars hide again whenever the game comes back into focus
        public override void OnWindowFocusChanged(bool hasFocus)
        {
            base.OnWindowFocusChanged(hasFocus);
            if (hasFocus)
                HideSystemBars();
        }

        // Hide the status and navigation bars; a swipe from the edge shows them for a moment
        void HideSystemBars()
        {
            if (System.OperatingSystem.IsAndroidVersionAtLeast(30))
            {
                Window.InsetsController?.Hide(WindowInsets.Type.SystemBars());
                if (Window.InsetsController != null)
                    Window.InsetsController.SystemBarsBehavior = (int)WindowInsetsControllerBehavior.ShowTransientBarsBySwipe;
            }
            else
            {
#pragma warning disable CA1422 // the old way, for Android 7 to 10
                Window.DecorView.SystemUiFlags = SystemUiFlags.ImmersiveSticky | SystemUiFlags.Fullscreen | SystemUiFlags.HideNavigation
                    | SystemUiFlags.LayoutStable | SystemUiFlags.LayoutFullscreen | SystemUiFlags.LayoutHideNavigation;
#pragma warning restore CA1422
            }
        }

        // Pads the game in from the status and navigation bars and any camera cut-out
        [SupportedOSPlatform("android30.0")]
        class SystemBarsPadding : Java.Lang.Object, View.IOnApplyWindowInsetsListener
        {
            public WindowInsets OnApplyWindowInsets(View view, WindowInsets insets)
            {
                Insets bars = insets.GetInsets(WindowInsets.Type.SystemBars() | WindowInsets.Type.DisplayCutout());
                view.SetPadding(bars.Left, bars.Top, bars.Right, bars.Bottom);
                return WindowInsets.Consumed;
            }
        }
    }
}
