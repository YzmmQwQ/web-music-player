<template>
  <div id="app">
    <Playlist />
  </div>
</template>

<script setup>
import Playlist from './components/Playlist.vue';
</script>

<style>
/* Reset default styles */
html, body {
  margin: 0;
  padding: 0;
  height: 100%;
}

#app {
  font-family: "MiSans", "Segoe UI", "Microsoft YaHei", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #2c3e50;
  min-height: 100vh;
}
</style>
