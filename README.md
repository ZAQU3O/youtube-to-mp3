# 🎵 YouTube to MP3 Converter

Uma aplicação completa para converter vídeos do YouTube e arquivos de áudio para MP3, desenvolvida com Vue.js e Node.js. A aplicação é instalável como PWA (Progressive Web App).

## ✨ Características

- 📺 **Conversão do YouTube**: Cole links de vídeos do YouTube e converta para MP3
- 📁 **Upload de Arquivos**: Faça upload de arquivos de áudio/vídeo e converta para MP3
- 🎵 **Alta Qualidade**: Conversão em 320kbps para melhor qualidade de áudio
- 📱 **PWA**: Aplicação instalável no desktop e mobile
- 🎨 **Interface Moderna**: Design responsivo e intuitivo
- ⚡ **Performance**: Processamento rápido com FFmpeg
- 🔄 **Progress Tracking**: Acompanhe o progresso da conversão

## 🛠️ Tecnologias Utilizadas

### Frontend
- **Vue.js 3** - Framework JavaScript reativo
- **Vite** - Build tool moderna e rápida
- **Axios** - Cliente HTTP para API requests
- **PWA Plugin** - Para funcionalidades de Progressive Web App

### Backend
- **Node.js** - Runtime JavaScript
- **Express.js** - Framework web minimalista
- **FFmpeg** - Processamento de áudio/vídeo
- **ytdl-core** - Download de vídeos do YouTube
- **Multer** - Upload de arquivos

## 📋 Pré-requisitos

- **Node.js** (versão 16 ou superior)
- **npm** ou **yarn**
- **FFmpeg** (incluído automaticamente via ffmpeg-static)

## 🚀 Instalação e Execução

### 1. Clone ou baixe o projeto
```bash
cd youtube-to-mp3
```

### 2. Instale as dependências
```bash
npm install
```

### 3. Execute em modo de desenvolvimento
```bash
npm run dev
```

Isso irá iniciar:
- **Frontend**: http://localhost:3000
- **Backend**: http://localhost:3001

### 4. Para produção
```bash
# Build do frontend
npm run build

# Executar apenas o servidor de produção
npm start
```

## 📁 Estrutura do Projeto

```
youtube-to-mp3/
├── public/                 # Arquivos estáticos e ícones PWA
├── src/                    # Código fonte Vue.js
│   ├── components/         # Componentes Vue
│   │   ├── YouTubeConverter.vue
│   │   └── FileConverter.vue
│   ├── App.vue            # Componente principal
│   ├── main.js            # Ponto de entrada
│   └── style.css          # Estilos globais
├── server/                 # Backend Node.js
│   ├── index.js           # Servidor Express
│   ├── uploads/           # Arquivos temporários de upload
│   └── downloads/         # Arquivos convertidos para download
├── package.json           # Dependências e scripts
├── vite.config.js         # Configuração do Vite e PWA
└── README.md             # Este arquivo
```

## 🎯 Como Usar

### Converter do YouTube
1. Acesse a aba "YouTube"
2. Cole a URL do vídeo do YouTube
3. Clique em "Prévia" para validar (opcional)
4. Clique em "Converter para MP3"
5. Aguarde o processamento
6. Baixe o arquivo MP3 gerado

### Converter Arquivo Local
1. Acesse a aba "Arquivo"
2. Selecione um arquivo de áudio/vídeo ou arraste para a área
3. Clique em "Converter para MP3"
4. Aguarde o processamento
5. Baixe o arquivo MP3 convertido

## 📱 Instalação como PWA

### Desktop (Chrome/Edge)
1. Acesse a aplicação no navegador
2. Clique no ícone de instalação na barra de endereços
3. Confirme a instalação

### Mobile
1. Acesse a aplicação no navegador
2. Use a opção "Adicionar à Tela Inicial"
3. A aplicação será instalada como um app nativo

## 🔧 Formatos Suportados

### Entrada (Upload)
- **Áudio**: MP3, WAV, OGG, FLAC, AAC
- **Vídeo**: MP4, AVI, MOV, WMV, FLV

### Saída
- **MP3**: 320kbps, 44.1kHz, Stereo

## ⚙️ Configurações Avançadas

### Personalizar Porta do Servidor
```bash
PORT=3002 npm start
```

### Limpeza Automática
A aplicação limpa automaticamente arquivos temporários após 1 hora.

Para limpeza manual:
```bash
curl -X DELETE http://localhost:3001/api/cleanup
```

## 🛡️ Limitações

- **Tamanho máximo de arquivo**: 100MB
- **Apenas áudio**: A conversão extrai apenas o áudio dos vídeos
- **YouTube**: Alguns vídeos podem estar bloqueados por região ou direitos autorais

## 🔍 Troubleshooting

### Erro: "Could not extract functions" (YouTube)
- **Solução**: Esse erro ocorre quando o YouTube muda sua API
- **Implementado**: Biblioteca atualizada (`@distube/ytdl-core`) com melhor suporte
- **Workaround**: Use a aba "Arquivo" para converter arquivos baixados manualmente
- Consulte `TROUBLESHOOTING.md` para mais detalhes

### Erro: "Video unavailable"
- O vídeo pode estar privado, removido ou com restrições geográficas

### Erro: "Formato não suportado"
- Verifique se o arquivo está em um dos formatos suportados

### Servidor não inicia
- Verifique se as portas 3000 e 3001 estão disponíveis
- Execute `npm install` novamente

## 📝 Scripts Disponíveis

```bash
npm run dev          # Desenvolvimento (frontend + backend)
npm run client:dev   # Apenas frontend
npm run server:dev   # Apenas backend
npm run build        # Build de produção
npm run preview      # Preview do build
npm start            # Servidor de produção
```

## 🤝 Contribuição

1. Faça um fork do projeto
2. Crie uma branch para sua feature (`git checkout -b feature/AmazingFeature`)
3. Commit suas mudanças (`git commit -m 'Add some AmazingFeature'`)
4. Push para a branch (`git push origin feature/AmazingFeature`)
5. Abra um Pull Request

## 📄 Licença

Este projeto está sob a licença MIT. Veja o arquivo `LICENSE` para mais detalhes.

## ⚠️ Aviso Legal

Esta aplicação é destinada apenas para uso pessoal e educacional. Respeite os direitos autorais e termos de serviço do YouTube e outras plataformas ao usar esta ferramenta.

---

Desenvolvido com ❤️ usando Vue.js e Node.js