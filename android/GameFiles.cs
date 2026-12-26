using Android.Content.Res;
using Android.Webkit;
using System.Collections.Generic;
using System.IO;

namespace BocageTactics
{
    // Serves the game's files from inside the app at a proper https address, the way Android's own
    // WebViewAssetLoader does. That way the "?v=280" on the page's links is fine (a plain file address would look for a
    // file with "?v=280" in its name) and the page keeps its local storage like any web site.
    public class GameFiles : WebViewClient
    {
        // The address the game's files are served at; Android keeps this name for apps' own files
        public const string Origin = "https://appassets.androidplatform.net/";

        // What kind of file each ending is, so the page reads it properly
        static readonly Dictionary<string, string> Kinds = new Dictionary<string, string>
        {
            { ".html", "text/html" },
            { ".css", "text/css" },
            { ".js", "text/javascript" },
            { ".mp3", "audio/mpeg" },
            { ".jpg", "image/jpeg" },
            { ".png", "image/png" },
            { ".woff2", "font/woff2" },
            { ".svg", "image/svg+xml" },
        };

        // The app's files
        readonly AssetManager assets;

        public GameFiles(AssetManager assets)
        {
            this.assets = assets;
        }

        // Every request the page makes: the game's own files come from the app, anything else is left alone
        public override WebResourceResponse ShouldInterceptRequest(WebView view, IWebResourceRequest request)
        {
            // Only our own address
            string address = request.Url.ToString();
            if (!address.StartsWith(Origin))
                return base.ShouldInterceptRequest(view, request);

            // The file's path inside the app, without the "?v=280" or any "#..."
            string path = request.Url.Path.TrimStart('/');

            // The file, or a "not found" if the game asks for one it doesn't have
            try
            {
                Stream file = assets.Open(path);
                return new WebResourceResponse(KindOf(path), KindOf(path).StartsWith("text") ? "utf-8" : null, file);
            }
            catch (Java.IO.FileNotFoundException)
            {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, null);
            }
        }

        // Never leave the game: any link elsewhere stays shut
        public override bool ShouldOverrideUrlLoading(WebView view, IWebResourceRequest request)
        {
            return !request.Url.ToString().StartsWith(Origin);
        }

        // The kind of file a path is, from its ending
        static string KindOf(string path)
        {
            string ending = Path.GetExtension(path).ToLowerInvariant();
            if (Kinds.TryGetValue(ending, out string kind))
                return kind;
            return "application/octet-stream";
        }
    }
}
