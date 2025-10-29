<template>
  <div class="file-converter">
    <form @submit.prevent="convertFile">
      <div class="form-group">
        <label class="form-label" for="file-input">
          📁 Selecione o arquivo de áudio/vídeo
        </label>
        <div 
          class="file-upload"
          @dragover.prevent="dragOver = true"
          @dragleave.prevent="dragOver = false"
          @drop.prevent="handleDrop"
        >
          <input
            id="file-input"
            ref="fileInput"
            type="file"
            class="file-upload-input"
            accept="audio/*,video/*,.mp4,.avi,.mov,.wmv,.flv,.mp3,.wav,.ogg,.flac,.aac"
            @change="handleFileSelect"
            :disabled="loading"
          />
          <label 
            class="file-upload-label" 
            :class="{ 'drag-over': dragOver }"
            for="file-input"
          >
            <div class="file-icon">
              {{ selectedFile ? '📄' : '📁' }}
            </div>
            <div v-if="selectedFile">
              <strong>{{ selectedFile.name }}</strong>
              <br>
              <small>{{ formatFileSize(selectedFile.size) }}</small>
            </div>
            <div v-else>
              <strong>Clique para selecionar um arquivo</strong>
              <br>
              <small>ou arraste e solte aqui</small>
              <br>
              <small>Formatos suportados: MP3, WAV, OGG, FLAC, AAC, MP4, AVI, MOV</small>
            </div>
          </label>
        </div>
      </div>

      <button 
        type="submit" 
        class="btn btn-primary"
        :disabled="loading || !selectedFile"
      >
        <span v-if="loading" class="loading"></span>
        <span v-else>🔄</span>
        {{ loading ? 'Convertendo...' : 'Converter para MP3' }}
      </button>

      <button 
        v-if="selectedFile && !loading"
        type="button" 
        class="btn btn-secondary"
        @click="clearFile"
        style="margin-left: 10px;"
      >
        🗑️ Limpar
      </button>
    </form>

    <!-- File Info -->
    <div v-if="selectedFile" class="video-info">
      <h3>📄 {{ selectedFile.name }}</h3>
      <p><strong>Tamanho:</strong> {{ formatFileSize(selectedFile.size) }}</p>
      <p><strong>Tipo:</strong> {{ selectedFile.type || 'Desconhecido' }}</p>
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
  name: 'FileConverter',
  data() {
    return {
      selectedFile: null,
      loading: false,
      message: '',
      messageClass: '',
      progress: 0,
      downloadData: null,
      dragOver: false
    }
  },
  methods: {
    handleFileSelect(event) {
      const file = event.target.files[0]
      if (file) {
        this.selectFile(file)
      }
    },

    handleDrop(event) {
      this.dragOver = false
      const files = event.dataTransfer.files
      if (files.length > 0) {
        this.selectFile(files[0])
      }
    },

    selectFile(file) {
      // Validar tipo de arquivo
      const allowedTypes = [
        'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/aac',
        'video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/x-flv'
      ]

      const allowedExtensions = ['.mp3', '.wav', '.ogg', '.flac', '.aac', '.mp4', '.avi', '.mov', '.wmv', '.flv']
      const fileExtension = file.name.toLowerCase().slice(file.name.lastIndexOf('.'))

      if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
        this.showMessage('Formato de arquivo não suportado', 'error')
        return
      }

      // Validar tamanho (100MB)
      if (file.size > 100 * 1024 * 1024) {
        this.showMessage('Arquivo muito grande. Máximo permitido: 100MB', 'error')
        return
      }

      this.selectedFile = file
      this.clearMessages()
    },

    async convertFile() {
      if (!this.selectedFile) return

      this.loading = true
      this.progress = 0
      this.downloadData = null
      this.clearMessages()

      // Simular progresso
      const progressInterval = setInterval(() => {
        if (this.progress < 90) {
          this.progress += Math.random() * 10
        }
      }, 300)

      try {
        const formData = new FormData()
        formData.append('audioFile', this.selectedFile)

        const response = await axios.post('/api/convert-file', formData, {
          headers: {
            'Content-Type': 'multipart/form-data'
          },
          onUploadProgress: (progressEvent) => {
            const uploadProgress = Math.round(
              (progressEvent.loaded * 50) / progressEvent.total
            )
            this.progress = Math.max(this.progress, uploadProgress)
          }
        })

        this.progress = 100
        this.downloadData = response.data
        this.showMessage('Conversão concluída com sucesso!', 'success')

      } catch (error) {
        console.error('Erro na conversão:', error)
        this.showMessage(
          error.response?.data?.error || 'Erro durante a conversão',
          'error'
        )
      } finally {
        clearInterval(progressInterval)
        this.loading = false
      }
    },

    clearFile() {
      this.selectedFile = null
      this.downloadData = null
      this.clearMessages()
      this.$refs.fileInput.value = ''
    },

    formatFileSize(bytes) {
      if (bytes === 0) return '0 Bytes'
      const k = 1024
      const sizes = ['Bytes', 'KB', 'MB', 'GB']
      const i = Math.floor(Math.log(bytes) / Math.log(k))
      return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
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
    }
  }
}
</script>