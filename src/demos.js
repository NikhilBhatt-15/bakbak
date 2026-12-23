// `spot` is where the object sits in its photo.
const b = (by, mood, line, sound = 'none') => ({ by, mood, line, sound });
export const DEMOS = [
  { photo: '/demo/chappal.webp', spot: { x: .11, y: .31, w: .6, h: .66 }, name: 'चप्पल चाचा', pitch: 1.2, rate: 1.08, object: 'flip-flop', personality: 'Hot-tempered and always hunting for its missing partner.',
    beats: [b(0, 'dramatic', 'पूरे घर में मुझे ढूंढते हो, और मिलता हूं सोफे के नीचे!'), b(0, 'angry', 'मम्मी के हाथ में आ गया ना, तो सीधा तुम्हें ढूंढूंगा।', 'slap')] },
  { photo: '/demo/clock.webp', spot: { x: .1, y: .32, w: .76, h: .56 }, name: 'अलार्म अंकल', pitch: .88, rate: .98, object: 'alarm clock', personality: 'A retired-teacher type who is always right.',
    beats: [b(0, 'smug', 'बेटा, रात को छह बजे का अलार्म लगाते हो।'), b(0, 'angry', 'और सुबह मुझे थप्पड़ मारकर सुला देते हो!', 'slap'), b(0, 'smug', 'नौकरी मेरी है या तुम्हारी?', 'ding')] },
  { photo: '/demo/broom.webp', spot: { x: .05, y: .4, w: .54, h: .48 }, name: 'झाड़ू जी', pitch: 1.4, rate: 1, object: 'broom', personality: 'A neglected film hero in his own mind.',
    beats: [b(0, 'dramatic', 'साल में एक बार दिवाली पर याद करते हो मुझे।', 'dhoom'), b(0, 'sad', 'बाकी दिन धूल और मैं, बस एक दूसरे को देखते रहते हैं।', 'sad')] },
];
// Alarm clock (0) against flip-flop (1).
export const DEMO_FIGHT = {
  cast: [1, 0],
  beats: [
    b(1, 'angry', 'सुबह सुबह चिल्लाते हो, पूरा मोहल्ला जगा देते हो!'), b(0, 'smug', 'मैं समय का पाबंद हूं। तुम तो हमेशा अकेले मिलते हो।', 'ding'),
    b(1, 'dramatic', 'मेरा जोड़ीदार खोया है, इज़्ज़त नहीं!', 'dhoom'), b(0, 'smug', 'इज़्ज़त? तुम्हें तो बाथरूम के बाहर खड़ा रखते हैं।'),
    b(1, 'angry', 'और तुम्हें रोज़ थप्पड़ पड़ता है, वो भी नींद में!', 'slap'), b(0, 'sad', 'वो थप्पड़ नहीं, स्नूज़ है। प्यार का इज़हार।', 'sad'),
  ],
  endings: [
    [b(0, 'happy', 'देखा! समय बड़ा बलवान, और मैं उसका मालिक।', 'ding'), b(1, 'sad', 'ठीक है, जा रहा हूं सोफे के नीचे। ढूंढते रहना।', 'boing')],
    [b(1, 'happy', 'चप्पल चाचा जीत गए! अब सब लाइन में खड़े हो जाओ।', 'slap'), b(0, 'sleepy', 'कल सुबह देखता हूं, कौन उठाता है तुम सबको।', 'sad')],
  ],
};
