import type { Locale } from "../i18n/locales";

export const PRIVACY_CONTACT = "support@aegis-digi.online";
export const PRIVACY_UPDATED = "2026-12-30";

export interface PrivacySection {
  id: string;
  heading: string;
  paragraphs?: string[];
  items?: string[];
}

export interface PrivacyPolicy {
  title: string;
  updated: string;
  intro: string;
  sections: PrivacySection[];
}

const en: PrivacyPolicy = {
  title: "Privacy policy",
  updated: "Last updated {date}",
  intro:
    "Aegis is a free, fan-made Digimon card game. This page explains what data Aegis keeps, why, and what you can do about it. Questions go to {contact}.",
  sections: [
    {
      id: "collect",
      heading: "What we keep",
      items: [
        "Account: your display name, avatar, and how you sign in. Email sign-in keeps your email address; Discord sign-in keeps your Discord user ID and avatar.",
        "Game data: your saved decks, match results, statistics, recent matches, and the list of replays you saved.",
        "Reports you send: bug and feedback reports, including the match details you attach. They can be copied to our public issue tracker on GitHub without your email address.",
        "Technical data: server logs and match logs, including IP addresses, used to keep the game running, stop abuse, and fix bugs.",
        "Clicks during a match: which button or card you pressed, where on the screen, when, your window size, and whether you used a mouse, touch, a keyboard or a gamepad. We never record what you type. We keep clicks in the match logs and, if a player reports the match, with that report. Only Aegis administrators and ranked judges can read them, to fix bugs and review reports.",
        "Error reports: when the game breaks in your browser, it sends us the error message, the code location (stack), your browser user agent, the game version, and the match ID if you were in a match. We store these reports on Aegis servers and use them only to fix bugs.",
        "To investigate errors, disconnections and stuck matches, we may send Sentry in the United States the game version, code locations, match and room IDs, technical reconnection details, and, when a match prompt stays unanswered, its type, whether it was on screen, and your window size. Sentry receives the IP address during transmission. We do not send chat, cards or session recordings to Sentry.",
        "On your device: a sign-in cookie and your interface preferences. We use no advertising or analytics trackers.",
      ],
    },
    {
      id: "google-drive",
      heading: "Google Drive",
      paragraphs: [
        "You can choose to save replays in your own Google Drive. Aegis asks only for the drive.file permission: it can create files in an “Aegis Replays” folder and open the files it created. It cannot see any other file in your Drive.",
        "The Google access token stays in your browser and is never sent to our servers. Our servers keep only the Drive file ID and the match summary, so your replay list appears on every device where you sign in.",
        "If you make a replay public, Aegis sets that file to “anyone with the link can view” and our server delivers it to people who open the link. Making it private again removes that access.",
        "You can disconnect Google Drive in Settings, or revoke access in your Google account. Files already saved stay in your Drive until you delete them.",
        "Aegis's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy, including the Limited Use requirements.",
      ],
    },
    {
      id: "profile-pictures",
      heading: "Profile pictures",
      paragraphs: [
        "When you upload a profile picture, our server sends the image to OpenAI's moderation service to check it for sexual or graphic violent content. Only the image is sent: no name, email, or account ID.",
        "If OpenAI cannot answer, our own server checks the picture instead. If no check works, the upload is refused and your previous picture stays.",
        "A refused picture is not stored. We keep only pictures that pass the check.",
      ],
    },
    {
      id: "messages",
      heading: "Chat and messages",
      paragraphs: [
        "Match chat goes to the other player and, when the room allows it, to spectators. Our server logs also record match chat for a short time.",
        "We keep direct messages between friends for 30 days and then delete them.",
        "A filter replaces offensive words before other players see them. When the filter changes a direct message, we also keep the text you typed for the same 30 days.",
        "When a player reports a conversation, we save the reported messages, who wrote them, and the text typed before the filter changed it. Only Aegis administrators can read these reports, and we do not copy them to GitHub. We keep these reports after the original messages are deleted so we can act on repeated abuse.",
        "If we mute or suspend an account, we keep the type of sanction, the reason, and the dates.",
      ],
    },
    {
      id: "use",
      heading: "How we use it",
      paragraphs: [
        "We use this data only to run Aegis: sign you in, match players, show your profile and replays, send sign-in emails, and fix problems. We do not sell data, show ads, or use your data to train AI models.",
      ],
    },
    {
      id: "retention",
      heading: "How long we keep it",
      paragraphs: [
        "Account and game data stay while your account exists. A finished match you did not save is removed from your replay list after 7 days. Logs are kept only as long as we need them to run and debug the game.",
      ],
    },
    {
      id: "choices",
      heading: "Your choices",
      paragraphs: [
        "You can edit your profile and delete decks or saved replays at any time. To get a copy of your data or delete your account, email {contact} from the address you sign in with, or tell us your Discord user.",
      ],
    },
    {
      id: "changes",
      heading: "Changes",
      paragraphs: ["If this policy changes, we update this page and the date at the top."],
    },
  ],
};

const ptBR: PrivacyPolicy = {
  title: "Política de privacidade",
  updated: "Atualizada em {date}",
  intro:
    "Aegis é um jogo de cartas Digimon gratuito, feito por fãs. Esta página explica quais dados o Aegis guarda, por quê e o que você pode fazer. Dúvidas: {contact}.",
  sections: [
    {
      id: "collect",
      heading: "O que guardamos",
      items: [
        "Conta: seu nome de exibição, avatar e forma de login. O login por e-mail guarda seu endereço de e-mail; o login pelo Discord guarda seu ID de usuário e avatar do Discord.",
        "Dados de jogo: seus decks salvos, resultados de partidas, estatísticas, partidas recentes e a lista de replays que você salvou.",
        "Relatos que você envia: relatos de bugs e feedback, incluindo os detalhes da partida anexados. Eles podem ser copiados para nosso rastreador público de problemas no GitHub, sem seu e-mail.",
        "Dados técnicos: logs do servidor e das partidas, incluindo endereços IP, usados para manter o jogo funcionando, impedir abusos e corrigir bugs.",
        "Cliques durante a partida: qual botão ou carta você pressionou, em que ponto da tela, quando, o tamanho da janela e se você usou mouse, toque, teclado ou controle. Nunca registramos o que você digita. Guardamos os cliques nos logs da partida e, se um jogador reportar a partida, junto com esse relato. Só administradores do Aegis e juízes das partidas ranqueadas podem lê-los, para corrigir bugs e analisar relatos.",
        "Relatórios de erro: quando o jogo falha no seu navegador, ele nos envia a mensagem de erro, o local no código (stack), o user agent do navegador, a versão do jogo e o ID da partida, se você estava em uma. Guardamos esses relatórios nos servidores do Aegis e os usamos só para corrigir bugs.",
        "Para investigar falhas, desconexões e partidas travadas, podemos enviar ao Sentry nos Estados Unidos a versão do jogo, locais no código, identificadores de partida e sala, dados técnicos de reconexão e, quando um pedido da partida fica sem resposta, o tipo do pedido, se ele estava na tela e o tamanho da janela. O Sentry recebe o endereço IP durante a transmissão. Não enviamos chat, cartas ou gravações de sessão ao Sentry.",
        "No seu dispositivo: um cookie de login e suas preferências de interface. Não usamos rastreadores de anúncios ou de análise.",
      ],
    },
    {
      id: "google-drive",
      heading: "Google Drive",
      paragraphs: [
        "Você pode escolher salvar replays no seu próprio Google Drive. O Aegis pede apenas a permissão drive.file: ele pode criar arquivos numa pasta “Aegis Replays” e abrir os arquivos que ele criou. Ele não vê nenhum outro arquivo do seu Drive.",
        "O token de acesso do Google fica no seu navegador e nunca é enviado aos nossos servidores. Nossos servidores guardam apenas o ID do arquivo no Drive e o resumo da partida, para sua lista de replays aparecer em todo dispositivo onde você entrar.",
        "Se você tornar um replay público, o Aegis define o arquivo como “qualquer pessoa com o link pode ver” e nosso servidor o entrega a quem abrir o link. Torná-lo privado de novo remove esse acesso.",
        "Você pode desconectar o Google Drive nas Configurações ou revogar o acesso na sua Conta do Google. Os arquivos já salvos ficam no seu Drive até você apagá-los.",
        "O uso e a transferência, pelo Aegis, de informações recebidas das APIs do Google seguem a Política de Dados do Usuário dos Serviços de API do Google, incluindo os requisitos de Uso Limitado.",
      ],
    },
    {
      id: "profile-pictures",
      heading: "Fotos de perfil",
      paragraphs: [
        "Quando você envia uma foto de perfil, nosso servidor manda a imagem ao serviço de moderação da OpenAI para verificar se há conteúdo sexual ou de violência explícita. Só a imagem é enviada: sem nome, e-mail ou ID da conta.",
        "Se a OpenAI não responder, nosso próprio servidor verifica a foto. Se nenhuma verificação funcionar, o envio é recusado e sua foto anterior continua.",
        "Uma foto recusada não é guardada. Guardamos só as fotos aprovadas na verificação.",
      ],
    },
    {
      id: "messages",
      heading: "Chat e mensagens",
      paragraphs: [
        "O chat da partida é exibido para o outro jogador e, quando a sala permite, para os espectadores. Os logs do nosso servidor também registram o chat da partida por um curto período.",
        "Guardamos as mensagens diretas entre amigos por 30 dias e depois as excluímos.",
        "Um filtro substitui palavras ofensivas antes que outros jogadores as vejam. Quando o filtro altera uma mensagem direta, também guardamos o texto que você digitou pelo mesmo prazo de 30 dias.",
        "Quando um jogador denuncia uma conversa, salvamos as mensagens denunciadas, quem as escreveu e o texto digitado antes de o filtro alterá-lo. Apenas administradores do Aegis podem ler essas denúncias, e não as copiamos para o GitHub. Mantemos essas denúncias mesmo depois que as mensagens originais são excluídas, para que possamos agir em casos de abuso repetido.",
        "Se silenciarmos ou suspendermos uma conta, guardamos o tipo de sanção, o motivo e as datas.",
      ],
    },
    {
      id: "use",
      heading: "Como usamos",
      paragraphs: [
        "Usamos esses dados só para operar o Aegis: fazer seu login, formar partidas, mostrar seu perfil e replays, enviar e-mails de login e corrigir problemas. Não vendemos dados, não exibimos anúncios e não usamos seus dados para treinar modelos de IA.",
      ],
    },
    {
      id: "retention",
      heading: "Por quanto tempo guardamos",
      paragraphs: [
        "Dados de conta e de jogo ficam enquanto sua conta existir. Uma partida terminada que você não salvou sai da sua lista de replays após 7 dias. Logs ficam só pelo tempo necessário para operar e depurar o jogo.",
      ],
    },
    {
      id: "choices",
      heading: "Suas escolhas",
      paragraphs: [
        "Você pode editar seu perfil e apagar decks ou replays salvos a qualquer momento. Para receber uma cópia dos seus dados ou excluir sua conta, escreva para {contact} a partir do e-mail que você usa para entrar, ou informe seu usuário do Discord.",
      ],
    },
    {
      id: "changes",
      heading: "Mudanças",
      paragraphs: ["Se esta política mudar, atualizamos esta página e a data no topo."],
    },
  ],
};

const es: PrivacyPolicy = {
  title: "Política de privacidad",
  updated: "Actualizada el {date}",
  intro:
    "Aegis es un juego de cartas Digimon gratuito hecho por fans. Esta página explica qué datos guarda Aegis, por qué y qué puedes hacer. Dudas: {contact}.",
  sections: [
    {
      id: "collect",
      heading: "Qué guardamos",
      items: [
        "Cuenta: tu nombre visible, avatar y forma de inicio de sesión. El inicio por correo guarda tu dirección de correo; el inicio con Discord guarda tu ID de usuario y avatar de Discord.",
        "Datos de juego: tus mazos guardados, resultados de partidas, estadísticas, partidas recientes y la lista de replays que guardaste.",
        "Reportes que envías: reportes de errores y comentarios, incluidos los detalles de la partida adjuntos. Pueden copiarse a nuestro gestor público de incidencias en GitHub, sin tu correo.",
        "Datos técnicos: registros del servidor y de partidas, incluidas direcciones IP, usados para mantener el juego, evitar abusos y corregir errores.",
        "Clics durante la partida: qué botón o carta pulsaste, en qué punto de la pantalla, cuándo, el tamaño de la ventana y si usaste ratón, pantalla táctil, teclado o mando. Nunca registramos lo que escribes. Guardamos los clics en los registros de la partida y, si un jugador reporta la partida, junto con ese reporte. Solo los administradores de Aegis y los jueces de partidas clasificatorias pueden leerlos, para corregir errores y revisar reportes.",
        "Informes de errores: cuando el juego falla en tu navegador, nos envía el mensaje de error, la ubicación en el código (stack), el user agent de tu navegador, la versión del juego y el ID de la partida si estabas en una. Guardamos estos informes en los servidores de Aegis y los usamos solo para corregir errores.",
        "Para investigar errores, desconexiones y partidas bloqueadas podemos enviar a Sentry en Estados Unidos la versión del juego, ubicaciones en el código, identificadores de partida y sala, datos técnicos de reconexión y, cuando una solicitud de la partida queda sin respuesta, su tipo, si estaba en pantalla y el tamaño de la ventana. Sentry recibe la dirección IP durante la transmisión. No enviamos chats, cartas ni grabaciones de sesiones a Sentry.",
        "En tu dispositivo: una cookie de sesión y tus preferencias de interfaz. No usamos rastreadores de publicidad ni de analítica.",
      ],
    },
    {
      id: "google-drive",
      heading: "Google Drive",
      paragraphs: [
        "Puedes guardar replays en tu propio Google Drive. Aegis solo pide el permiso drive.file: puede crear archivos en una carpeta “Aegis Replays” y abrir los archivos que creó. No puede ver ningún otro archivo de tu Drive.",
        "El token de acceso de Google se queda en tu navegador y nunca se envía a nuestros servidores. Nuestros servidores solo guardan el ID del archivo en Drive y el resumen de la partida, para que tu lista de replays aparezca en cada dispositivo donde inicies sesión.",
        "Si haces público un replay, Aegis configura el archivo como “cualquier persona con el enlace puede verlo” y nuestro servidor lo entrega a quien abra el enlace. Volverlo privado elimina ese acceso.",
        "Puedes desconectar Google Drive en Ajustes o revocar el acceso en tu cuenta de Google. Los archivos ya guardados siguen en tu Drive hasta que los borres.",
        "El uso y la transferencia por parte de Aegis de la información recibida de las API de Google cumplen la Política de Datos de Usuario de los Servicios de API de Google, incluidos los requisitos de Uso Limitado.",
      ],
    },
    {
      id: "profile-pictures",
      heading: "Fotos de perfil",
      paragraphs: [
        "Cuando subes una foto de perfil, nuestro servidor envía la imagen al servicio de moderación de OpenAI para comprobar si tiene contenido sexual o de violencia explícita. Solo se envía la imagen: sin nombre, correo ni ID de cuenta.",
        "Si OpenAI no responde, nuestro propio servidor revisa la foto. Si ninguna revisión funciona, la subida se rechaza y tu foto anterior se mantiene.",
        "Una foto rechazada no se guarda. Solo guardamos las fotos que pasan la revisión.",
      ],
    },
    {
      id: "messages",
      heading: "Chat y mensajes",
      paragraphs: [
        "El chat de la partida llega al otro jugador y, cuando la sala lo permite, a los espectadores. Los registros de nuestro servidor también guardan el chat de la partida durante poco tiempo.",
        "Guardamos los mensajes directos entre amigos durante 30 días y luego los eliminamos.",
        "Un filtro reemplaza las palabras ofensivas antes de que otros jugadores las vean. Cuando el filtro cambia un mensaje directo, también guardamos el texto que escribiste durante los mismos 30 días.",
        "Cuando un jugador reporta una conversación, guardamos los mensajes reportados, quién los escribió y el texto escrito antes de que el filtro lo cambiara. Solo los administradores de Aegis pueden leer estos reportes y no los copiamos a GitHub. Los conservamos después de eliminar los mensajes originales para poder actuar ante abusos repetidos.",
        "Si silenciamos o suspendemos una cuenta, guardamos el tipo de sanción, el motivo y las fechas.",
      ],
    },
    {
      id: "use",
      heading: "Cómo lo usamos",
      paragraphs: [
        "Usamos estos datos solo para operar Aegis: iniciar tu sesión, emparejar jugadores, mostrar tu perfil y replays, enviar correos de inicio de sesión y corregir problemas. No vendemos datos, no mostramos anuncios ni usamos tus datos para entrenar modelos de IA.",
      ],
    },
    {
      id: "retention",
      heading: "Cuánto tiempo lo guardamos",
      paragraphs: [
        "Los datos de cuenta y de juego se mantienen mientras exista tu cuenta. Una partida terminada que no guardaste sale de tu lista de replays tras 7 días. Los registros se guardan solo el tiempo necesario para operar y depurar el juego.",
      ],
    },
    {
      id: "choices",
      heading: "Tus opciones",
      paragraphs: [
        "Puedes editar tu perfil y borrar mazos o replays guardados cuando quieras. Para recibir una copia de tus datos o eliminar tu cuenta, escribe a {contact} desde el correo con el que inicias sesión, o indícanos tu usuario de Discord.",
      ],
    },
    {
      id: "changes",
      heading: "Cambios",
      paragraphs: ["Si esta política cambia, actualizamos esta página y la fecha de arriba."],
    },
  ],
};

const it: PrivacyPolicy = {
  title: "Informativa sulla privacy",
  updated: "Aggiornata il {date}",
  intro:
    "Aegis è un gioco di carte Digimon gratuito creato dai fan. Questa pagina spiega quali dati conserva Aegis, perché e cosa puoi fare. Domande: {contact}.",
  sections: [
    {
      id: "collect",
      heading: "Cosa conserviamo",
      items: [
        "Account: nome visualizzato, avatar e modalità di accesso. L’accesso via email conserva il tuo indirizzo email; l’accesso con Discord conserva il tuo ID utente e l’avatar Discord.",
        "Dati di gioco: i mazzi salvati, i risultati delle partite, le statistiche, le partite recenti e l’elenco dei replay che hai salvato.",
        "Segnalazioni che invii: segnalazioni di bug e feedback, inclusi i dettagli della partita allegati. Possono essere copiate nel nostro issue tracker pubblico su GitHub, senza il tuo indirizzo email.",
        "Dati tecnici: log del server e delle partite, inclusi gli indirizzi IP, usati per far funzionare il gioco, prevenire abusi e correggere bug.",
        "Clic durante la partita: quale pulsante o carta hai premuto, in quale punto dello schermo, quando, le dimensioni della finestra e se hai usato mouse, tocco, tastiera o controller. Non registriamo mai ciò che scrivi. Conserviamo i clic nei log della partita e, se un giocatore segnala la partita, insieme a quella segnalazione. Solo gli amministratori di Aegis e i giudici delle partite classificate possono leggerli, per correggere bug ed esaminare le segnalazioni.",
        "Segnalazioni di errore: quando il gioco si blocca nel tuo browser, ci invia il messaggio di errore, la posizione nel codice (stack), lo user agent del browser, la versione del gioco e l’ID della partita, se eri in partita. Conserviamo queste segnalazioni sui server di Aegis e le usiamo solo per correggere bug.",
        "Per diagnosticare errori, disconnessioni e partite bloccate possiamo inviare a Sentry negli Stati Uniti la versione del gioco, la posizione nel codice, gli identificativi della partita e della stanza, dati tecnici sulla riconnessione e, quando una richiesta della partita resta senza risposta, il tipo di richiesta, se era sullo schermo e le dimensioni della finestra. Sentry riceve l’indirizzo IP durante la trasmissione. Non inviamo chat, carte o registrazioni della sessione a Sentry.",
        "Sul tuo dispositivo: un cookie di accesso e le preferenze dell’interfaccia. Non usiamo tracker pubblicitari o di analisi.",
      ],
    },
    {
      id: "google-drive",
      heading: "Google Drive",
      paragraphs: [
        "Puoi scegliere di salvare i replay nel tuo Google Drive. Aegis chiede solo il permesso drive.file: può creare file in una cartella “Aegis Replays” e aprire i file che ha creato. Non può vedere nessun altro file del tuo Drive.",
        "Il token di accesso Google resta nel tuo browser e non viene mai inviato ai nostri server. I nostri server conservano solo l’ID del file su Drive e il riepilogo della partita, così l’elenco dei replay appare su ogni dispositivo in cui accedi.",
        "Se rendi pubblico un replay, Aegis imposta il file come “chiunque abbia il link può visualizzarlo” e il nostro server lo consegna a chi apre il link. Renderlo di nuovo privato rimuove questo accesso.",
        "Puoi scollegare Google Drive nelle Impostazioni o revocare l’accesso dal tuo account Google. I file già salvati restano nel tuo Drive finché non li elimini.",
        "L’uso e il trasferimento da parte di Aegis delle informazioni ricevute dalle API di Google rispettano le Norme sui dati utente dei servizi API di Google, inclusi i requisiti di Uso limitato.",
      ],
    },
    {
      id: "profile-pictures",
      heading: "Immagini del profilo",
      paragraphs: [
        "Quando carichi un’immagine del profilo, il nostro server invia l’immagine al servizio di moderazione di OpenAI per verificare se contiene contenuti sessuali o di violenza esplicita. Viene inviata solo l’immagine: nessun nome, email o ID dell’account.",
        "Se OpenAI non risponde, il nostro server controlla l’immagine. Se nessun controllo funziona, il caricamento viene rifiutato e l’immagine precedente resta.",
        "Un’immagine rifiutata non viene conservata. Conserviamo solo le immagini che superano il controllo.",
      ],
    },
    {
      id: "messages",
      heading: "Chat e messaggi",
      paragraphs: [
        "La chat della partita arriva all’altro giocatore e, quando la stanza lo consente, agli spettatori. Anche i log del nostro server la registrano per un breve periodo.",
        "Conserviamo i messaggi diretti tra amici per 30 giorni, poi li eliminiamo.",
        "Un filtro sostituisce le parole offensive prima che gli altri giocatori le vedano. Quando il filtro modifica un messaggio diretto, conserviamo anche il testo che hai scritto per gli stessi 30 giorni.",
        "Quando un giocatore segnala una conversazione, salviamo i messaggi segnalati, chi li ha scritti e il testo digitato prima che il filtro lo modificasse. Solo gli amministratori di Aegis possono leggere queste segnalazioni e non le copiamo su GitHub. Le conserviamo anche dopo l’eliminazione dei messaggi originali, così possiamo intervenire in caso di abusi ripetuti.",
        "Se silenziamo o sospendiamo un account, conserviamo il tipo di sanzione, il motivo e le date.",
      ],
    },
    {
      id: "use",
      heading: "Come li usiamo",
      paragraphs: [
        "Usiamo questi dati solo per far funzionare Aegis: farti accedere, abbinare i giocatori, mostrare profilo e replay, inviare email di accesso e risolvere problemi. Non vendiamo dati, non mostriamo pubblicità e non usiamo i tuoi dati per addestrare modelli di IA.",
      ],
    },
    {
      id: "retention",
      heading: "Per quanto tempo",
      paragraphs: [
        "I dati dell’account e di gioco restano finché esiste il tuo account. Una partita terminata che non hai salvato esce dall’elenco dei replay dopo 7 giorni. I log restano solo per il tempo necessario a gestire e correggere il gioco.",
      ],
    },
    {
      id: "choices",
      heading: "Le tue scelte",
      paragraphs: [
        "Puoi modificare il profilo ed eliminare mazzi o replay salvati in qualsiasi momento. Per ricevere una copia dei tuoi dati o eliminare l’account, scrivi a {contact} dall’indirizzo con cui accedi, oppure indicaci il tuo utente Discord.",
      ],
    },
    {
      id: "changes",
      heading: "Modifiche",
      paragraphs: ["Se questa informativa cambia, aggiorniamo questa pagina e la data in alto."],
    },
  ],
};

export const PRIVACY_POLICIES: Record<Locale, PrivacyPolicy> = {
  en,
  "pt-BR": ptBR,
  es,
  it,
  ko: en,
  ja: en,
  "zh-CN": en,
  "zh-TW": en,
  fr: en,
  de: en,
  id: en,
};
