// Full Home Assistant frontend, embedded with Home Assistant's supported
// external-authentication API. The long-lived token stays in native secure
// storage; it is only handed to the frontend when it asks for it.
import {useCallback, useRef} from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import WebView, {WebViewMessageEvent} from 'react-native-webview';
import {HASettings, normalizeHaUrl} from './haSettings';
import {HMLogger} from './logger';

const Logger = new HMLogger('HaWebView.tsx');

// Home Assistant calls window.externalApp.getExternalAuth(options) when it is
// loaded with ?external_auth=1. We forward the request to native code and call
// the supplied callback with the token from Keystore-backed storage.
const EXTERNAL_AUTH_BRIDGE = `
(function () {
  if (window.__hassdisplayAuthBridge) { return; }
  window.__hassdisplayAuthBridge = true;
  function send(type, options) {
    try {
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: type,
        options: options || {}
      }));
    } catch (err) {}
  }
  window.externalApp = {
    getExternalAuth: function (options) {
      send('getExternalAuth', options);
    },
    revokeExternalAuth: function (options) {
      send('revokeExternalAuth', options);
    }
  };
  true;
})();
`;

function frontendUrl(haUrl: string): string {
  const base = normalizeHaUrl(haUrl);
  if (!base) {
    return '';
  }
  return base.includes('?')
    ? `${base}&external_auth=1`
    : `${base}/?external_auth=1`;
}

interface HaWebViewProps {
  haUrl: string;
  onOpenSettings: () => void;
}

export default function HaWebView({haUrl, onOpenSettings}: HaWebViewProps) {
  const webView = useRef<WebView | null>(null);
  const uri = frontendUrl(haUrl);

  const onMessage = useCallback(async (event: WebViewMessageEvent) => {
    let message: any;
    try {
      message = JSON.parse(String(event.nativeEvent.data));
    } catch (e) {
      return;
    }
    if (!message || typeof message.type !== 'string') {
      return;
    }
    Logger.info(`Frontend requested ${message.type}`);
    let options = message.options ?? {};
    // Android external auth passes options as a serialized JSON string.
    if (typeof options === 'string') {
      try {
        options = JSON.parse(options);
      } catch (_) {
        options = {};
      }
    }
    const callback =
      typeof options.callback === 'string'
        ? options.callback
        : message.type === 'getExternalAuth'
        ? 'externalAuthSetToken'
        : 'externalAuthRevokeToken';
    // Only call simple identifiers; never evaluate arbitrary page input.
    if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(callback)) {
      Logger.warn('Rejected external auth callback name');
      return;
    }
    const view = webView.current;
    if (!view) {
      return;
    }
    if (message.type === 'getExternalAuth') {
      try {
        const token = await HASettings.getToken();
        Logger.info(token ? 'Provided token to HA frontend' : 'No HA token available');
        if (token) {
          view.injectJavaScript(
            `${callback}(true, ${JSON.stringify({
              access_token: token,
              // Long-lived tokens do not expire during normal use.
              expires_in: 10 * 365 * 24 * 60 * 60,
            })}); true;`,
          );
        } else {
          view.injectJavaScript(`${callback}(false); true;`);
        }
      } catch (e) {
        Logger.error(`Unable to provide external auth token: ${e}`);
        view.injectJavaScript(`${callback}(false); true;`);
      }
      return;
    }
    if (message.type === 'revokeExternalAuth') {
      // Revoking from the frontend should not delete the app's saved token.
      view.injectJavaScript(`${callback}(true); true;`);
    }
  }, []);

  if (!uri) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Home Assistant is not configured</Text>
        <Text style={styles.hint}>
          Add your Home Assistant URL and long-lived access token in Settings.
        </Text>
        <TouchableOpacity style={styles.button} onPress={onOpenSettings}>
          <Text style={styles.buttonText}>Open Settings</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <WebView
        key={uri}
        ref={webView}
        source={{uri}}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState
        allowsFullscreenVideo
        mixedContentMode="always"
        injectedJavaScriptBeforeContentLoaded={EXTERNAL_AUTH_BRIDGE}
        onMessage={onMessage}
        onLoad={event => Logger.info(`Loaded ${event.nativeEvent.url}`)}
        renderLoading={() => (
          <View style={styles.loading} pointerEvents="none">
            <ActivityIndicator color="#ffffff" size="large" />
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  webview: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loading: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  hint: {
    textAlign: 'center',
    marginBottom: 16,
  },
  button: {
    backgroundColor: '#03a9f4',
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
