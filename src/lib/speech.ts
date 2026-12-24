import * as Speech from 'expo-speech';

export function speakZh(text: string): void {
  try {
    Speech.stop();
  } catch {
    // 沒有正在播放的語音時，停止會失敗，可以略過。
  }
  Speech.speak(text, {
    language: 'zh-TW',
    pitch: 1,
    rate: 0.92,
  });
}
