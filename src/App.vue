<template>
  <div class="container">
    <!-- Header -->
    <header class="header">
      <h1>🎵 YouTube to MP3</h1>
      <p>Converta vídeos do YouTube e arquivos de áudio para MP3</p>
    </header>

    <!-- Main Content -->
    <main class="main-content">
      <!-- Tabs -->
      <div class="tabs">
        <button 
          class="tab-button" 
          :class="{ active: activeTab === 'youtube' }"
          @click="activeTab = 'youtube'"
        >
          📺 YouTube
        </button>
        <button 
          class="tab-button" 
          :class="{ active: activeTab === 'file' }"
          @click="activeTab = 'file'"
        >
          📁 Arquivo
        </button>
      </div>

      <!-- Tab Content -->
      <div class="tab-content">
        <!-- YouTube Tab -->
        <div v-if="activeTab === 'youtube'">
          <YouTubeConverter />
        </div>

        <!-- File Tab -->
        <div v-if="activeTab === 'file'">
          <FileConverter />
        </div>
      </div>
    </main>
  </div>
</template>

<script>
import YouTubeConverter from './components/YouTubeConverter.vue'
import FileConverter from './components/FileConverter.vue'

export default {
  name: 'App',
  components: {
    YouTubeConverter,
    FileConverter
  },
  data() {
    return {
      activeTab: 'youtube'
    }
  }
}
</script>