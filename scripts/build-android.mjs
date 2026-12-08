import { execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const isWindows = process.platform === 'win32'
const rootDir = process.cwd()
const androidDir = path.join(rootDir, 'android')
const gradleCmd = isWindows ? 'gradlew.bat' : './gradlew'

console.log('Syncing Capacitor Android project...')
execSync('npx cap sync android', { stdio: 'inherit', cwd: rootDir })

console.log('Building Android debug APK...')
execSync(`${gradleCmd} assembleDebug`, {
  stdio: 'inherit',
  cwd: androidDir,
})

const apkPath = path.join(
  androidDir,
  'app',
  'build',
  'outputs',
  'apk',
  'debug',
  'app-debug.apk',
)
if (fs.existsSync(apkPath)) {
  console.log(`\nAndroid APK built successfully:\n  ${apkPath}`)
}
