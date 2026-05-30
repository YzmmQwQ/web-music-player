# Yzmm Music

一个基于 Vue 3 + Vite 的在线歌单播放器，使用 Meting API 获取网易云歌单、歌词和播放链接。

## 功能

- 播放 Meting 歌单
- 歌词滚动与当前行高亮
- 中英歌词拆分显示
- 纯音乐提示识别
- 歌单与歌词视图切换
- 深浅色模式
- 音量本地记忆
- 桌面、窄屏、矮屏和移动端适配

## 配置

在 `.env` 中配置歌单来源：

```env
VITE_SONG_API="https://met.api.xiaoguan.fit/api"
VITE_SONG_SERVER="netease"
VITE_SONG_TYPE="playlist"
VITE_SONG_ID="17925231611"
```

## 开发

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
```

## 致谢

设计部分参考了 [ldx123000/Hydrogen-Music](https://github.com/ldx123000/Hydrogen-Music)。
