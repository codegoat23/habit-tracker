const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const IMPORT_TARGET = 'import androidx.glance.appwidget.SizeMode';
const IMPORT_REPLACEMENT = [
  'import androidx.glance.action.clickable',
  'import androidx.glance.appwidget.SizeMode',
  'import androidx.glance.appwidget.action.actionStartActivity',
].join('\n');

const ENV_TARGET = '    val environment = getWidgetEnvironment(appContext)';
const ENV_REPLACEMENT = [
  '    val widthDp = size.width.value.takeIf { it.isFinite() && it > 0f }',
  '      ?: options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)',
  '        .takeIf { it > 0 }?.toFloat()',
  '    val heightDp = size.height.value.takeIf { it.isFinite() && it > 0f }',
  '      ?: options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)',
  '        .takeIf { it > 0 }?.toFloat()',
  '    val widgetSizeEnv: Map<String, Any?> = if (widthDp != null && heightDp != null) {',
  '      mapOf(',
  '        "widgetSize" to mapOf(',
  '          "width" to widthDp.toDouble(),',
  '          "height" to heightDp.toDouble()',
  '        )',
  '      )',
  '    } else {',
  '      emptyMap()',
  '    }',
  '    val environment = getWidgetEnvironment(appContext) + widgetSizeEnv',
].join('\n');

const RETURN_TARGET =
  '    return node.toPeekRoot(appContext, InteractionSource.Widget(widgetName), size)';
const RETURN_REPLACEMENT = [
  '    val root = node.toPeekRoot(appContext, InteractionSource.Widget(widgetName), size)',
  '    val launchIntent = appContext.packageManager',
  '      .getLaunchIntentForPackage(appContext.packageName)',
  '      ?.apply {',
  '        addFlags(',
  '          android.content.Intent.FLAG_ACTIVITY_NEW_TASK or',
  '            android.content.Intent.FLAG_ACTIVITY_CLEAR_TOP or',
  '            android.content.Intent.FLAG_ACTIVITY_SINGLE_TOP',
  '        )',
  '      }',
  '    if (launchIntent != null) {',
  '      root.modifier = root.modifier.clickable(actionStartActivity(launchIntent))',
  '    }',
  '    return root',
].join('\n');

/**
 * Enhances expo-widgets on Android during prebuild/EAS builds:
 * 1. Forwards Glance's live `DpSize` (from `SizeMode.Exact`) to widget JS via
 *    `environment.widgetSize = { width, height }` for dynamic resize scaling.
 * 2. Attaches `actionStartActivity` to the widget root so tapping anywhere on
 *    the widget launches the app (while child Button actions still work).
 */
const withAndroidWidgetSize = (config) => {
  return withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const expoWidgetsPkg = require.resolve('expo-widgets/package.json', {
        paths: [modConfig.modRequest.projectRoot],
      });
      const peekWidgetPath = path.join(
        path.dirname(expoWidgetsPkg),
        'android/src/main/java/expo/modules/widgets/ExpoWidgetsPeekWidget.kt',
      );

      if (!fs.existsSync(peekWidgetPath)) {
        return modConfig;
      }

      let source = fs.readFileSync(peekWidgetPath, 'utf8');
      let changed = false;

      if (
        !source.includes('import androidx.glance.appwidget.action.actionStartActivity') &&
        source.includes(IMPORT_TARGET)
      ) {
        source = source.replace(IMPORT_TARGET, IMPORT_REPLACEMENT);
        changed = true;
      }

      if (!source.includes('"widgetSize"') && source.includes(ENV_TARGET)) {
        source = source.replace(ENV_TARGET, ENV_REPLACEMENT);
        changed = true;
      }

      if (
        !source.includes('actionStartActivity(launchIntent)') &&
        source.includes(RETURN_TARGET)
      ) {
        source = source.replace(RETURN_TARGET, RETURN_REPLACEMENT);
        changed = true;
      }

      if (changed) {
        fs.writeFileSync(peekWidgetPath, source, 'utf8');
      }

      return modConfig;
    },
  ]);
};

module.exports = withAndroidWidgetSize;
