const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const play = require('play-dl');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Configurar FFmpeg
ffmpeg.setFfmpegPath(ffmpegStatic);

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Servir arquivos estáticos
app.use('/downloads', express.static(path.join(__dirname, 'downloads')));

// Configuração do multer para upload de arquivos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, 'uploads'));
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 100 * 1024 * 1024 // 100MB
  },
  fileFilter: (req, file, cb) => {
    // Aceitar vários formatos de áudio e vídeo
    const allowedMimes = [
      'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/flac', 'audio/aac',
      'video/mp4', 'video/avi', 'video/mov', 'video/wmv', 'video/flv'
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Formato de arquivo não suportado'), false);
    }
  }
});

// Função para converter arquivo para MP3
const convertToMp3 = (inputPath, outputPath, title = 'audio') => {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .toFormat('mp3')
      .audioBitrate(320)
      .audioChannels(2)
      .audioFrequency(44100)
      .on('end', () => {
        console.log('Conversão concluída:', outputPath);
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('Erro na conversão:', err);
        reject(err);
      })
      .save(outputPath);
  });
};

// Função para limpar nome do arquivo
const sanitizeFilename = (filename) => {
  return filename
    .replace(/[^\w\s-]/gi, '') // Remove caracteres especiais
    .replace(/\s+/g, '-') // Substitui espaços por hífens
    .substring(0, 100); // Limita o tamanho
};

// Função simples para validar URL do YouTube
const isValidYouTubeUrl = (url) => {
  const youtubeRegex = /^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+/;
  return youtubeRegex.test(url);
};

// Função alternativa usando play-dl
const downloadWithPlayDl = async (url, outputPath, title) => {
  try {
    console.log('🔄 Tentando conversão com play-dl...');
    
    // Obter stream de áudio diretamente
    const stream = await play.stream(url, { 
      quality: 2, // audio only
      discordPlayerCompatibility: false 
    });
    
    if (!stream || !stream.stream) {
      throw new Error('Não foi possível obter stream de áudio');
    }

    console.log('✅ Stream obtido com play-dl, iniciando conversão...');
    
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout na conversão com play-dl'));
      }, 300000); // 5 minutos

      ffmpeg(stream.stream)
        .toFormat('mp3')
        .audioBitrate(320)
        .audioChannels(2)
        .audioFrequency(44100)
        .on('start', (commandLine) => {
          console.log('🎵 FFmpeg iniciado com play-dl:', commandLine);
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`📊 Progresso play-dl: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          clearTimeout(timeout);
          console.log('✅ Conversão concluída com play-dl:', outputPath);
          resolve(outputPath);
        })
        .on('error', (error) => {
          clearTimeout(timeout);
          console.error('❌ Erro FFmpeg com play-dl:', error);
          reject(error);
        })
        .save(outputPath);
    });
  } catch (error) {
    console.error('❌ Erro geral play-dl:', error);
    throw error;
  }
};

// Rota para converter arquivo enviado
app.post('/api/convert-file', upload.single('audioFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum arquivo foi enviado' });
    }

    const inputPath = req.file.path;
    const originalName = path.parse(req.file.originalname).name;
    const sanitizedName = sanitizeFilename(originalName);
    const outputFilename = `${sanitizedName}-${Date.now()}.mp3`;
    const outputPath = path.join(__dirname, 'downloads', outputFilename);

    // Converter arquivo para MP3
    await convertToMp3(inputPath, outputPath, sanitizedName);

    // Remover arquivo original
    await fs.remove(inputPath);

    // Retornar URL para download
    res.json({
      success: true,
      downloadUrl: `/downloads/${outputFilename}`,
      filename: outputFilename,
      title: sanitizedName
    });

  } catch (error) {
    console.error('Erro na conversão do arquivo:', error);
    res.status(500).json({ error: 'Erro interno do servidor durante a conversão' });
  }
});

// Rota para converter vídeo do YouTube
app.post('/api/convert-youtube', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: 'URL do YouTube é obrigatória' });
    }

    // Validar URL do YouTube
    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ error: 'URL do YouTube inválida' });
    }

    console.log('Processando URL:', url);

    // Obter informações do vídeo com timeout e retry
    let videoInfo;
    try {
      videoInfo = await Promise.race([
        ytdl.getInfo(url, {
          requestOptions: {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
          }
        }),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout ao obter informações do vídeo')), 30000)
        )
      ]);
    } catch (infoError) {
      console.error('Erro ao obter informações do vídeo:', infoError);
      throw new Error('Não foi possível acessar este vídeo. Pode estar privado ou restrito.');
    }

    const videoTitle = videoInfo.videoDetails.title;
    const sanitizedTitle = sanitizeFilename(videoTitle);
    
    const outputFilename = `${sanitizedTitle}-${Date.now()}.mp3`;
    const outputPath = path.join(__dirname, 'downloads', outputFilename);

    console.log('🎵 Iniciando download do áudio:', videoTitle);

    // Usar play-dl diretamente (mais estável que ytdl-core atualmente)
    try {
      console.log('🚀 Usando play-dl para conversão...');
      await downloadWithPlayDl(url, outputPath, sanitizedTitle);
      console.log('✅ Conversão concluída com sucesso!');
    } catch (playDlError) {
      console.error('❌ Erro com play-dl:', playDlError);
      
      // Se play-dl falhar, tentar ytdl-core como backup
      console.log('🔄 Tentando backup com ytdl-core...');
      try {
        const audioStream = ytdl(url, {
          quality: 'highestaudio',
          filter: 'audioonly',
          requestOptions: {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
          }
        });

        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            reject(new Error('Timeout ytdl-core'));
          }, 300000);

          ffmpeg(audioStream)
            .toFormat('mp3')
            .audioBitrate(320)
            .audioChannels(2)
            .audioFrequency(44100)
            .on('end', () => {
              clearTimeout(timeout);
              resolve();
            })
            .on('error', reject)
            .save(outputPath);
        });

        console.log('✅ Backup ytdl-core funcionou!');
      } catch (ytdlError) {
        console.error('❌ Ambos os métodos falharam');
        throw new Error(`Conversão falhou: ${playDlError.message}`);
      }
    }

    res.json({
      success: true,
      downloadUrl: `/downloads/${outputFilename}`,
      filename: outputFilename,
      title: sanitizedTitle,
      originalTitle: videoTitle
    });

  } catch (error) {
    console.error('🚨 Erro na conversão do YouTube:', error);
    
    if (error.message.includes('Video unavailable') || error.message.includes('unavailable')) {
      res.status(400).json({ 
        error: 'Vídeo não disponível ou foi removido',
        suggestion: 'Tente com outro vídeo público e recente'
      });
    } else if (error.message.includes('private') || error.message.includes('Private video')) {
      res.status(400).json({ 
        error: 'Vídeo privado não pode ser convertido',
        suggestion: 'Use apenas vídeos públicos'
      });
    } else if (error.message.includes('restricted') || error.message.includes('blocked')) {
      res.status(400).json({ 
        error: 'Vídeo bloqueado ou com restrições regionais',
        suggestion: 'Tente com vídeos sem restrições geográficas'
      });
    } else if (error.message.includes('Timeout')) {
      res.status(408).json({ 
        error: 'Timeout na conversão. Tente novamente com um vídeo menor.',
        suggestion: 'Use vídeos de até 10 minutos para melhor performance'
      });
    } else if (error.message.includes('Could not extract') || error.message.includes('extract functions') || error.message.includes('Todas as tentativas')) {
      res.status(503).json({ 
        error: 'Ambos os métodos de conversão falharam. O YouTube pode ter mudado sua API.',
        suggestion: 'Tente novamente em alguns minutos ou use a aba "Arquivo" para converter arquivos baixados manualmente'
      });
    } else {
      res.status(500).json({ 
        error: `Erro interno: ${error.message}`,
        suggestion: 'Se o problema persistir, use a conversão por arquivo'
      });
    }
  }
});

// Rota para validar URL do YouTube
app.post('/api/validate-youtube', async (req, res) => {
  try {
    const { url } = req.body;

    if (!url) {
      return res.status(400).json({ error: 'URL é obrigatória' });
    }

    if (!ytdl.validateURL(url)) {
      return res.status(400).json({ error: 'URL do YouTube inválida' });
    }

    console.log('🔍 Validando URL:', url);

    // Usar play-dl diretamente para validação (mais estável)
    try {
      console.log('✅ Validando com play-dl...');
      const playVideoInfo = await Promise.race([
        play.video_info(url),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout na validação')), 15000)
        )
      ]);
      
      if (playVideoInfo && playVideoInfo.video_details) {
        res.json({
          valid: true,
          title: playVideoInfo.video_details.title,
          duration: parseInt(playVideoInfo.video_details.durationInSec || 0),
          thumbnail: playVideoInfo.video_details.thumbnails?.[0]?.url || null
        });
      } else {
        throw new Error('Informações do vídeo não disponíveis');
      }
    } catch (playValidationError) {
      console.error('❌ Validação play-dl falhou:', playValidationError);
      
      // Tentar ytdl-core como backup
      try {
        console.log('🔄 Tentando backup ytdl-core para validação...');
        const videoInfo = await Promise.race([
          ytdl.getBasicInfo(url, {
            requestOptions: {
              headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
              }
            }
          }),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Timeout ytdl-core')), 10000)
          )
        ]);
        
        res.json({
          valid: true,
          title: videoInfo.videoDetails.title,
          duration: parseInt(videoInfo.videoDetails.lengthSeconds),
          thumbnail: videoInfo.videoDetails.thumbnails?.[0]?.url
        });
      } catch (ytdlValidationError) {
        console.error('❌ Ambas validações falharam');
        throw new Error('Não foi possível validar este vídeo');
      }
    }

  } catch (error) {
    console.error('Erro na validação:', error);
    
    if (error.message.includes('Video unavailable')) {
      res.status(400).json({ valid: false, error: 'Vídeo não disponível' });
    } else if (error.message.includes('private')) {
      res.status(400).json({ valid: false, error: 'Vídeo privado' });
    } else if (error.message.includes('Timeout')) {
      res.status(408).json({ valid: false, error: 'Timeout na validação' });
    } else {
      res.status(400).json({ 
        valid: false, 
        error: 'Não foi possível acessar este vídeo' 
      });
    }
  }
});

// Rota para limpar arquivos antigos (opcional)
app.delete('/api/cleanup', async (req, res) => {
  try {
    const downloadsDir = path.join(__dirname, 'downloads');
    const uploadsDir = path.join(__dirname, 'uploads');
    
    const now = Date.now();
    const oneHour = 60 * 60 * 1000; // 1 hora em millisegundos

    // Limpar downloads antigos
    const downloadFiles = await fs.readdir(downloadsDir);
    for (const file of downloadFiles) {
      const filePath = path.join(downloadsDir, file);
      const stats = await fs.stat(filePath);
      if (now - stats.mtime.getTime() > oneHour) {
        await fs.remove(filePath);
      }
    }

    // Limpar uploads antigos
    const uploadFiles = await fs.readdir(uploadsDir);
    for (const file of uploadFiles) {
      const filePath = path.join(uploadsDir, file);
      const stats = await fs.stat(filePath);
      if (now - stats.mtime.getTime() > oneHour) {
        await fs.remove(filePath);
      }
    }

    res.json({ success: true, message: 'Limpeza concluída' });
  } catch (error) {
    console.error('Erro na limpeza:', error);
    res.status(500).json({ error: 'Erro durante a limpeza' });
  }
});

// Rota de saúde
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Iniciar servidor
app.listen(PORT, () => {
  console.log(`🚀 Servidor rodando na porta ${PORT}`);
  console.log(`📁 Uploads: ${path.join(__dirname, 'uploads')}`);
  console.log(`📁 Downloads: ${path.join(__dirname, 'downloads')}`);
});