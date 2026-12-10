const { withGradleProperties } = require('@expo/config-plugins');

const withIncreasedMetaspace = (config) =>
  withGradleProperties(config, (config) => {
    const key = 'org.gradle.jvmargs';
    const value = '-Xmx6144m -XX:MaxMetaspaceSize=2048m';
    const existing = config.modResults.find((item) => item.type === 'property' && item.key === key);
    if (existing) {
      existing.value = value;
    } else {
      config.modResults.push({ type: 'property', key, value });
    }
    return config;
  });

const isDev = process.env.APP_VARIANT === 'development';
const googleServicesFile =
  process.env.GOOGLE_SERVICES_JSON || (isDev ? './google-services-dev.json' : './google-services.json');

export default {
  "expo": {
    "name": isDev ? "Expensify Dev" : "Expensify",
    "slug": "expensify",
    "version": "2.2.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon-transparent.png",
    "scheme": isDev ? "expensify-dev" : "expensify",
    "userInterfaceStyle": "automatic",
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "icon": "./assets/images/android-icon.png",
      "adaptiveIcon": {
        "foregroundImage": "./assets/images/android-icon.png",
        "backgroundColor": "#1B3365"
      },
      "package": isDev ? "com.sachinelavarasan.expensify.dev" : "com.sachinelavarasan.expensify",
      "googleServicesFile": googleServicesFile,
    },
    "web": {
      "bundler": "metro",
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      withIncreasedMetaspace,
      "expo-router",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/logo-transparent.png",
          "imageWidth": 200,
          "backgroundColor": "#F5F6FA",
          "dark": {
            "image": "./assets/images/logo-transparent-dark.png",
            // Matches DarkColors.background so launch doesn't jump navy -> graphite.
            "backgroundColor": "#0D0F16"
          }
        }
      ],
      [
        "expo-build-properties",
        {
          "ios": {
            "useFrameworks": "static"
          },
          "android": {
            "enableMinifyInReleaseBuilds": true,
            "enableShrinkResourcesInReleaseBuilds": true
          }
        }
      ],
      [
        "expo-notifications",
        {
          "defaultChannel": "default",
          "enableBackgroundRemoteNotifications": false
        }
      ],
      [
        "expo-speech-recognition",
        {
          "microphonePermission": "Expensify uses the microphone so you can add transactions by voice",
          "speechRecognitionPermission": "Expensify uses speech recognition to turn what you say into a transaction"
        }
      ],
      [
        "expo-image-picker",
        {
          "photosPermission": "Expensify wants access to your photos"
        }
      ],
      [
        "expo-quick-actions",
        {
          // Keys match the `icon` names in utils/quickActions.ts.
          "androidIcons": {
            "shortcut_expense": {
              "foregroundImage": "./assets/images/shortcuts/shortcut_expense.png",
              "backgroundColor": "#E14848"
            },
            "shortcut_income": {
              "foregroundImage": "./assets/images/shortcuts/shortcut_income.png",
              "backgroundColor": "#2F9E63"
            },
            "shortcut_transfer": {
              "foregroundImage": "./assets/images/shortcuts/shortcut_transfer.png",
              "backgroundColor": "#2A3B8F"
            }
          }
        }
      ],
      [
        "react-native-android-widget",
        {
          "fonts": [
            "./assets/fonts/Inter-Medium.ttf",
            "./assets/fonts/Inter-SemiBold.ttf",
            "./assets/fonts/Inter-Bold.ttf"
          ],
          "widgets": [
            {
              "name": "QuickSpend",
              "label": "Expensify – This month",
              "description": "This month's spending with quick add buttons",
              "minWidth": "250dp",
              "minHeight": "110dp",
              "targetCellWidth": 4,
              "targetCellHeight": 2,
              "resizeMode": "horizontal|vertical",
              // Android's floor is 30 min; also rolls "today" over after midnight.
              "updatePeriodMillis": 1800000
            }
          ]
        }
      ]
    ],
    "experiments": {
      "typedRoutes": true
    },
    "extra": {
      "router": {},
      "eas": {
        "projectId": "ee0659e6-673e-4d72-99b4-71ba8310ab58"
      }
    },
    "updates": {
      "url": "https://u.expo.dev/ee0659e6-673e-4d72-99b4-71ba8310ab58"
    },
    "runtimeVersion": {
      "policy": "appVersion"
    }
  }
}
