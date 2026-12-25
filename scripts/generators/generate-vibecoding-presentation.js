const Replicate = require('replicate');
const fs = require('fs');
const path = require('path');

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
});

const OUTPUT_DIR = 'output/vibecoding_presentation';

const SLIDES = [
  {
    title: "1. Title Slide",
    prompts: [
      "Divine programming temple with flowing code rivers, meditating programmer silhouette, surrounded by holographic AI interfaces, ethereal blue and gold lighting.",
      "Programmer in meditation among glowing digital interfaces, surrounded by light in temple style, merging biblical and futuristic elements.",
      "Scene of biblical creation merged with programming, worlds and code born together in light.",
    ],
  },
  {
    title: "2. In the Beginning Was the Word",
    prompts: [
      "Ancient scroll transforming into code editor, beams of light turning words into syntax, divine hand typing 'Let there be light'.",
      "God's hand writing 'Let there be light', gold letters floating in cosmos, merging religious iconography with programming interfaces.",
      "Fusion of religious art and code interfaces in creation scene, scrolls turning into code.",
    ],
  },
  {
    title: "3. What is VIBECODING?",
    prompts: [
      "Programmer speaking words transformed into glowing code structures in air, language flowing like river becoming algorithms.",
      "River-like language transforming into elegant algorithms with AI assistance, voice and light creating a mystical environment.",
      "No keyboards, just voice and light creating a mystical programming atmosphere.",
    ],
  },
  {
    title: "4. The Problem of Traditional Programming",
    prompts: [
      "Exhausted programmer chained to keyboard with mountains of documentation, old way of coding visualized in dark tones.",
      "Contrast between creative ideas in mind bubbles and messy code on screens, dramatic lighting showing the old coding path.",
      "Dramatic lighting revealing the old way of coding in dark hues, minimizing creativity.",
    ],
  },
  {
    title: "5. Solution - Divine Model",
    prompts: [
      "Radiant programmer in meditative pose with AI assistant as angel, words become applications, divine light connecting intentions.",
      "Words transforming into beautiful applications through dialogue with AI, no manual coding, just creation through exchange.",
      "Divine light links human intention with digital creation, pure creation through dialogue.",
    ],
  },
];

SLIDES.forEach(async (slide) => {
  for (let i = 0; i < slide.prompts.length; i++) {
    const prompt = slide.prompts[i];
    try {
        const output = await replicate.run("stability-ai/sdxl:39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b", {
        input: {
          prompt: prompt,
        },
      });

      const outputPath = path.join(OUTPUT_DIR, `${slide.title.replace(/[^a-z0-9]/gi, '_')}_variant_${i + 1}.png`);
      const response = await axios.get(output.result, { responseType: 'arraybuffer' });
      fs.writeFileSync(outputPath, response.data);

      console.log(`Generated: ${outputPath}`);

    } catch (error) {
      console.error(`Error generating slide ${slide.title} variant ${i + 1}:`, error);
    }
  }
});
