<template>
  <div class="youtube-converter">
    <form @submit.prevent="convertYouTube">
      <div class="form-group">
        <label class="form-label" for="youtube-url">
          🔗 URL do YouTube
        </label>
        <input
          id="youtube-url"
          v-model="youtubeUrl"
          type="url"
          class="form-input"
          placeholder="https://www.youtube.com/watch?v=..."
          :disabled="loading"
          @input="clearMessages"
        />
      </div>

      <button 
        type="button" 
        class="btn btn-secondary" 
        @click="validateUrl"
        :disabled="loading || !youtubeUrl"
        style="margin-right: 10px; margin-bottom: 15px;"
      >
        <span v-if="validating" class="loading"></span>
        <span v-else>🔍</span>
        {{ validating ? 'Validando...' : 'Prévia' }}
      </button>

      <button 
        type="submit" 
        class="btn btn-primary"
        :disabled="loading || !youtubeUrl"
      >
        <span v-if="loading" class="loading"></span>
        <span v-else>⬇️</span>
        {{ loading ? 'Convertendo...' : 'Converter para MP3' }}
      </button>
    </form>

    <!-- Video Info Preview -->
    <div v-if="videoInfo" class="video-info">
      <h3>📹 {{ videoInfo.title }}</h3>
      <p><strong>Duração:</strong> {{ formatDuration(videoInfo.duration) }}</p>
      <img 
        v-if="videoInfo.thumbnail" 
        :src="videoInfo.thumbnail" 
        alt="Thumbnail"
        style="max-width: 200px; border-radius: 8px; margin-top: 10px;"
      />
    </div>

    <!-- Progress -->
    <div v-if="loading" class="progress-container">
      <div class="progress-bar" :style="{ width: progress + '%' }"></div>
    </div>

    <!-- Messages -->
    <div v-if="message" class="message" :class="messageClass">
      {{ message }}
    </div>

    <!-- Download Section -->
    <div v-if="downloadData" class="download-section">
      <h3>✅ Conversão Concluída!</h3>
      <p><strong>Arquivo:</strong> {{ downloadData.title }}</p>
      <a 
        :href="getDownloadUrl(downloadData.downloadUrl)" 
        :download="downloadData.filename"
        class="btn btn-primary"
        style="margin-top: 15px;"
      >
        📥 Baixar MP3
      </a>
    </div>
  </div>
</template>

<script>
import axios from 'axios'

export default {
  name: 'YouTubeConverter',
  data() {
    return {
      youtubeUrl: '',
      loading: false,
      validating: false,
      message: '',
      messageClass: '',
      progress: 0,
      downloadData: null,
      videoInfo: null
    }
  },
  methods: {
    async validateUrl() {
      if (!this.youtubeUrl) return

      this.validating = true
      this.clearMessages()

      try {
        const response = await axios.post('/api/validate-youtube', {
          url: this.youtubeUrl
        })

        if (response.data.valid) {
          this.videoInfo = response.data
          this.showMessage('URL válida! Você pode prosseguir com a conversão.', 'success')
        }
      } catch (error) {
        this.videoInfo = null
        const errorMessage = error.response?.data?.error || 'Erro ao validar URL do YouTube'
        
        if (errorMessage.includes('extract functions')) {
          this.showMessage('⚠️ Serviço temporariamente indisponível. O YouTube mudou sua API. Tente novamente em alguns minutos.', 'error')
        } else {
          this.showMessage(errorMessage, 'error')
        }
      } finally {
        this.validating = false
      }
    },

    async convertYouTube() {
      if (!this.youtubeUrl) return

      this.loading = true
      this.progress = 0
      this.downloadData = null
      this.clearMessages()

      // Simular progresso
      const progressInterval = setInterval(() => {
        if (this.progress < 90) {
          this.progress += Math.random() * 10
        }
      }, 500)

      try {
        const response = await axios.post('/api/convert-youtube', {
          url: this.youtubeUrl
        })

        this.progress = 100
        this.downloadData = response.data
        this.showMessage('Conversão concluída com sucesso!', 'success')

      } catch (error) {
        console.error('Erro na conversão:', error)
        const errorMessage = error.response?.data?.error || 'Erro durante a conversão'
        
        if (errorMessage.includes('extract functions') || errorMessage.includes('temporariamente indisponível')) {
          this.showMessage('⚠️ O YouTube mudou sua API. Aguarde alguns minutos e tente novamente. Se o problema persistir, use a aba "Arquivo" para converter arquivos locais.', 'error')
        } else if (errorMessage.includes('Timeout')) {
          this.showMessage('⏱️ Timeout na conversão. Tente com um vídeo menor ou aguarde alguns minutos.', 'error')
        } else {
          this.showMessage(errorMessage, 'error')
        }
      } finally {
        clearInterval(progressInterval)
        this.loading = false
      }
    },

    formatDuration(seconds) {
      const mins = Math.floor(seconds / 60)
      const secs = seconds % 60
      return `${mins}:${secs.toString().padStart(2, '0')}`
    },

    getDownloadUrl(url) {
      return `http://localhost:3001${url}`
    },

    showMessage(text, type) {
      this.message = text
      this.messageClass = `message-${type}`
    },

    clearMessages() {
      this.message = ''
      this.messageClass = ''
      this.videoInfo = null
    }
  }
}
</script>