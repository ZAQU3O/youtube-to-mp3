const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');
const ffmpeg = require('fluent-ffmpeg');
const ffmpegStatic = require('ffmpeg-static');
const play = require('play-dl');
const YTDlpWrap = require('yt-dlp-wrap').default;
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3001;

// Configurar FFmpeg
ffmpeg.setFfmpegPath(ffmpegStatic);

// play-dl configurado (sem token necessário para uso básico)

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

// Função usando yt-dlp de forma mais robusta
const downloadWithYTDlp = async (url, outputPath, title) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('🎵 Tentando conversão com yt-dlp...');
      
      const timeout = setTimeout(() => {
        reject(new Error('Timeout na conversão yt-dlp'));
      }, 300000); // 5 minutos

      // Primeiro, tentar obter informações do vídeo para validar
      try {
        const videoInfo = await play.video_info(url);
        if (!videoInfo?.video_details) {
          throw new Error('Vídeo não encontrado');
        }
        console.log('📋 Vídeo validado:', videoInfo.video_details.title);
      } catch (infoError) {
        console.log('⚠️ Não foi possível validar com play-dl, continuando com yt-dlp...');
      }

      // Usar spawn do Node.js para executar yt-dlp
      const { spawn } = require('child_process');
      
      // Tentar diferentes comandos yt-dlp (Python primeiro no Windows)
      const ytdlpCommands = ['python', 'yt-dlp', 'youtube-dl'];
      
      let success = false;
      
      for (const command of ytdlpCommands) {
        try {
          console.log(`🔄 Tentando comando: ${command}`);
          
          let args;
          if (command === 'python') {
            args = [
              '-m', 'yt_dlp',
              '--extract-audio',
              '--audio-format', 'mp3',
              '--audio-quality', '320K',
              '--no-playlist',
              '--output', outputPath.replace('.mp3', '.%(ext)s'),
              url
            ];
          } else {
            args = [
              '--extract-audio',
              '--audio-format', 'mp3',
              '--audio-quality', '320K',
              '--no-playlist',
              '--output', outputPath.replace('.mp3', '.%(ext)s'),
              url
            ];
          }

          const process = spawn(command, args);
          
          process.stdout.on('data', (data) => {
            console.log(`📊 yt-dlp: ${data.toString().trim()}`);
          });

          process.stderr.on('data', (data) => {
            const errorStr = data.toString().trim();
            if (errorStr.includes('%')) {
              console.log(`📊 Progresso: ${errorStr}`);
            } else {
              console.log(`ℹ️ yt-dlp info: ${errorStr}`);
            }
          });

          process.on('close', (code) => {
            clearTimeout(timeout);
            if (code === 0) {
              console.log('✅ Download yt-dlp concluído:', outputPath);
              success = true;
              resolve(outputPath);
            } else {
              console.error(`❌ yt-dlp falhou com código: ${code}`);
              if (!success) {
                reject(new Error(`yt-dlp falhou com código ${code}`));
              }
            }
          });

          process.on('error', (error) => {
            console.log(`⚠️ Comando ${command} não encontrado:`, error.message);
            // Continuar para o próximo comando
          });

          // Aguardar um pouco para ver se o processo inicia
          await new Promise(resolve => setTimeout(resolve, 1000));
          
          // Se chegou aqui sem erro, sair do loop
          break;
          
        } catch (cmdError) {
          console.log(`⚠️ Erro com comando ${command}:`, cmdError.message);
          continue;
        }
      }
      
      if (!success) {
        throw new Error('yt-dlp não está instalado ou não funcionou');
      }

    } catch (error) {
      console.error('❌ Erro geral yt-dlp:', error);
      reject(error);
    }
  });
};

// Nova abordagem mais simples usando FFmpeg diretamente
const downloadWithDirectFFmpeg = async (url, outputPath, title) => {
  return new Promise(async (resolve, reject) => {
    try {
      console.log('🎵 Tentando download direto com FFmpeg...');
      
      const timeout = setTimeout(() => {
        reject(new Error('Timeout na conversão'));
      }, 300000); // 5 minutos

      // Usar FFmpeg diretamente com a URL do YouTube
      ffmpeg(url)
        .toFormat('mp3')
        .audioBitrate(320)
        .audioChannels(2)
        .audioFrequency(44100)
        .outputOptions([
          '-vn', // Sem vídeo
          '-ar', '44100', // Sample rate
          '-ac', '2', // Stereo
          '-b:a', '320k' // Bitrate
        ])
        .on('start', (commandLine) => {
          console.log('🎵 FFmpeg iniciado:', commandLine.substring(0, 100) + '...');
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`📊 Progresso: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          clearTimeout(timeout);
          console.log('✅ Download direto concluído:', outputPath);
          resolve(outputPath);
        })
        .on('error', (error) => {
          clearTimeout(timeout);
          console.error('❌ Erro FFmpeg direto:', error);
          reject(error);
        })
        .save(outputPath);

    } catch (error) {
      console.error('❌ Erro no download direto:', error);
      reject(error);
    }
  });
};

// Função usando play-dl melhorada (evita URLs undefined)
const downloadWithPlayDlRobust = async (url, outputPath, title) => {
  try {
    console.log('🔄 Tentando com play-dl robusto...');
    
    // Primeira validação: obter informações do vídeo
    const videoInfo = await play.video_info(url);
    if (!videoInfo || !videoInfo.video_details) {
      throw new Error('Não foi possível obter informações do vídeo');
    }

    console.log('📋 Vídeo validado:', videoInfo.video_details.title);
    
    // Verificar se há formatos disponíveis
    if (!videoInfo.format || videoInfo.format.length === 0) {
      throw new Error('Nenhum formato disponível');
    }

    // Filtrar formatos de áudio válidos (menos restritivo)
    let audioFormats = videoInfo.format.filter(format => 
      format.mimeType && 
      format.mimeType.includes('audio') && 
      format.url && 
      format.url !== 'undefined' && 
      format.url.startsWith('http')
    );

    console.log('🎵 Formatos de áudio puros encontrados:', audioFormats.length);

    // Se não há formatos apenas de áudio, tentar formatos com vídeo também
    if (audioFormats.length === 0) {
      audioFormats = videoInfo.format.filter(format => 
        format.url && 
        format.url !== 'undefined' && 
        format.url.startsWith('http') &&
        (format.mimeType.includes('audio') || format.mimeType.includes('video'))
      );
      console.log('🎵 Formatos com áudio (incluindo vídeo) encontrados:', audioFormats.length);
    }

    if (audioFormats.length === 0) {
      throw new Error('Nenhum formato com áudio válido encontrado');
    }

    // Usar o melhor formato de áudio
    const bestFormat = audioFormats.reduce((best, current) => {
      const bestBitrate = parseInt(best.bitrate) || 0;
      const currentBitrate = parseInt(current.bitrate) || 0;
      return currentBitrate > bestBitrate ? current : best;
    });

    console.log('🎯 Formato selecionado:', {
      bitrate: bestFormat.bitrate,
      mimeType: bestFormat.mimeType,
      url: bestFormat.url ? 'Válida' : 'Inválida'
    });

    // Conversão usando a URL do formato
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Timeout na conversão play-dl'));
      }, 300000);

      console.log('🎵 Iniciando conversão com URL direta...');

      ffmpeg(bestFormat.url)
        .toFormat('mp3')
        .audioBitrate(320)
        .audioChannels(2)
        .audioFrequency(44100)
        .outputOptions(['-vn']) // Remover vídeo se houver
        .on('start', () => {
          console.log('✅ FFmpeg iniciado com formato direto');
        })
        .on('progress', (progress) => {
          if (progress.percent) {
            console.log(`📊 Progresso: ${Math.round(progress.percent)}%`);
          }
        })
        .on('end', () => {
          clearTimeout(timeout);
          console.log('✅ Conversão concluída:', outputPath);
          resolve(outputPath);
        })
        .on('error', (error) => {
          clearTimeout(timeout);
          console.error('❌ Erro na conversão:', error);
          reject(error);
        })
        .save(outputPath);
    });

  } catch (error) {
    console.error('❌ Erro play-dl robusto:', error);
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

    // Validar URL do YouTube com regex simples
    if (!isValidYouTubeUrl(url)) {
      return res.status(400).json({ error: 'URL do YouTube inválida' });
    }

    console.log('🎵 Processando URL:', url);

    // Validar URL novamente antes de processar
    let cleanUrl = url.trim();
    if (!cleanUrl || cleanUrl === 'undefined' || cleanUrl === 'null') {
      return res.status(400).json({ 
        error: 'URL inválida ou vazia',
        suggestion: 'Por favor, forneça uma URL válida do YouTube'
      });
    }

    console.log('🔍 URL limpa para processamento:', cleanUrl);

    // Obter informações do vídeo usando play-dl
    let videoInfo;
    try {
      console.log('📋 Obtendo informações do vídeo...');
      videoInfo = await Promise.race([
        play.video_info(cleanUrl),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout ao obter informações')), 30000)
        )
      ]);

      if (!videoInfo?.video_details) {
        throw new Error('Informações do vídeo não disponíveis');
      }
    } catch (infoError) {
      console.error('❌ Erro ao obter informações:', infoError);
      return res.status(400).json({ 
        error: 'Não foi possível acessar este vídeo',
        suggestion: 'Verifique se o vídeo é público e a URL está correta'
      });
    }

    const videoTitle = videoInfo.video_details.title;
    const sanitizedTitle = sanitizeFilename(videoTitle);
    
    const outputFilename = `${sanitizedTitle}-${Date.now()}.mp3`;
    const outputPath = path.join(__dirname, 'downloads', outputFilename);

    console.log('🚀 Iniciando conversão:', videoTitle);

    // Tentar múltiplas abordagens (yt-dlp primeiro por ser mais confiável)
    const methods = [
      { name: 'YT-DLP', fn: downloadWithYTDlp },
      { name: 'Play-dl Robusto', fn: downloadWithPlayDlRobust },
      { name: 'FFmpeg Direto', fn: downloadWithDirectFFmpeg }
    ];

    let lastError = null;
    let success = false;

    for (const method of methods) {
      try {
        console.log(`🔄 Tentando método: ${method.name}`);
        await method.fn(cleanUrl, outputPath, sanitizedTitle);
        
        console.log(`✅ Sucesso com ${method.name}!`);
        success = true;
        break;
        
      } catch (methodError) {
        console.error(`❌ Falha com ${method.name}:`, methodError.message);
        lastError = methodError;
        continue;
      }
    }

    if (!success) {
      throw lastError || new Error('Todos os métodos de conversão falharam');
    }

    res.json({
      success: true,
      downloadUrl: `/downloads/${outputFilename}`,
      filename: outputFilename,
      title: sanitizedTitle,
      originalTitle: videoTitle
    });

  } catch (error) {
    console.error('🚨 Erro geral:', error);
    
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
        error: 'Timeout na conversão. Tente novamente.',
        suggestion: 'Use vídeos de até 10 minutos para melhor performance'
      });
    } else {
      res.status(500).json({ 
        error: `Erro na conversão: ${error.message}`,
        suggestion: 'Se o problema persistir, use a conversão por arquivo na outra aba'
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

    if (!isValidYouTubeUrl(url)) {
      return res.status(400).json({ error: 'URL do YouTube inválida' });
    }

    console.log('🔍 Validando URL:', url);

    try {
      console.log('✅ Obtendo informações com play-dl...');
      const videoInfo = await Promise.race([
        play.video_info(url),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Timeout na validação')), 15000)
        )
      ]);
      
      if (videoInfo?.video_details) {
        res.json({
          valid: true,
          title: videoInfo.video_details.title,
          duration: Number.parseInt(videoInfo.video_details.durationInSec || 0),
          thumbnail: videoInfo.video_details.thumbnails?.[0]?.url || null
        });
      } else {
        throw new Error('Informações do vídeo não disponíveis');
      }
    } catch (validationError) {
      console.error('❌ Validação falhou:', validationError);
      throw validationError;
    }

  } catch (error) {
    console.error('❌ Erro na validação:', error);
    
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