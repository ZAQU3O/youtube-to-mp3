// Teste simples para verificar se play-dl funciona
const play = require('play-dl');

async function testPlayDl() {
  try {
    console.log('🧪 Testando play-dl...');
    
    const testUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const info = await play.video_info(testUrl);
    
    if (info && info.video_details) {
      console.log('✅ play-dl funcionando!');
      console.log('Título:', info.video_details.title);
      console.log('Duração:', info.video_details.durationInSec, 'segundos');
    } else {
      console.log('❌ play-dl não retornou informações');
    }
    
  } catch (error) {
    console.error('❌ Erro no teste play-dl:', error);
  }
}

// Executar teste se este arquivo for chamado diretamente
if (require.main === module) {
  testPlayDl();
}

module.exports = { testPlayDl };