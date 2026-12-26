# Bakbak (बकबक)

Point your phone at anything at home. It grows a face and roasts you in Hindi.

**Try it:** https://bakbak-3ab.pages.dev

## Features
- Five characters on a shelf: tap one to hear it, throw it around, or drop it on another to start a fight
- Tap an object in the camera view, or choose, drop or paste a photo
- A Hindi name, personality and roast based on what's in the picture, in casual everyday Hindi
- Answer back by typing or speaking
- Fights: two objects argue in split screen, then you choose who won
- Faces that pop out, watch your pointer and change mood by sentence, with comic sound bursts
- Hindi speech made on the device, with a lip-synced cartoon face
- Vertical videos with sound, ready to share
- Laid out for laptops as well as phones; respects reduced motion
- Installs to the home screen; visitors don't need an account or key

## Set up
1. `npm install`
2. Put a [Gemini API key](https://aistudio.google.com/apikey) in a file called `.dev.vars`: `GEMINI_API_KEY=your-key`
3. `npm run dev`

Never commit `.dev.vars`. It is ignored by git.

## Put it online (Cloudflare Pages)
1. `npx wrangler pages project create bakbak --production-branch main`
2. `npx wrangler pages secret bulk .dev.vars --project-name bakbak`
3. `npm run deploy`

After changing the key, repeat steps 2 and 3.

## How it works
- `functions/api/talk.js` and `server/brain.js` hold the key, build the prompts and limit each visitor to about 12 requests a minute.
- `src/voice-worker.js` turns Hindi text into phonemes with eSpeak NG, then into speech with the Piper voice "Rohan" through ONNX Runtime. The voice is downloaded once (about 63 MB) and cached.
- `server/memes.js` is a hand-researched list of current memes. About half of the requests offer Gemini two of them, to use only if one fits. The list switches itself off 30 days after its `checked` date, so refresh it now and then.
- `src/shelf.js` runs the start screen's characters.
- `src/scene.js` and `src/face.js` draw the characters, and `src/clip.js` records the same drawing and sound as a video.
- `src/sounds.js` synthesises the sound effects.

## Licences
eSpeak NG is GPL-3.0, so this project is GPL-3.0-or-later. The voice comes from [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices); check the IIT Madras Indic TTS terms before commercial use.

The characters are cut from public domain photos on Wikimedia Commons: [chappal](https://commons.wikimedia.org/wiki/File:Indian_chappal,_Kolhapur,_late_20th_century_-_Bata_Shoe_Museum_-_DSC00448.JPG) by Daderot, [cooker](https://commons.wikimedia.org/wiki/File:Pressure_cooker2.JPG) by Ashish Bhatnagar, [clock](https://commons.wikimedia.org/wiki/File:Alarm_Clocks_20101105.jpg) by Batholith, [chai](https://commons.wikimedia.org/wiki/File:Masala_chai_served_in_two_earthen_kulhad_cups_on_tray.jpg) by Gkm563 and [broom](https://commons.wikimedia.org/wiki/File:20140418_broom2.jpg) by Yoshibay.
