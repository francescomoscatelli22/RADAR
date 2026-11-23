import type { Platform, SourceInfo } from "./feed";
import { AREAS, type AreaKey } from "./topic-areas";

/*
  Fonti consigliate nella registrazione (step "Chi vuoi seguire?"), legate alle AREE scelte tra gli interessi:
  chi ha scelto "Images and design" vede le fonti di immagini e design, non quelle di finanza o robotica.
  Due tipi di voce:
  - un'ORGANIZZAZIONE raccoglie tutti i suoi canali presenti in Radar (blog, YouTube, podcast): un tocco li segue insieme;
  - una FONTE SINGOLA si indica con il suo nome esatto (come appare in /api/sources).
  L'elenco è un dato: per aggiungerne una basta una riga in AREA_LISTS. Compare solo se la fonte esiste davvero
  (le fonti si abbinano per nome, non per id: gli id cambiano se si ricarica il database).
  L'ordine di ogni elenco è per importanza (prima le fonti primarie e le più utili).
*/

type Org = { id: string; name: string; test: RegExp; platforms?: Platform[] };

const MEDIA: Platform[] = ["article", "youtube", "podcast"]; // niente release del codice: sono per sviluppatori

export const FEATURED_ORGS: Org[] = [
  // AI generativa
  { id: "midjourney", name: "Midjourney", test: /^midjourney/i },
  { id: "runway", name: "Runway", test: /^runway/i },
  { id: "luma", name: "Luma AI", test: /^luma ai/i },
  { id: "krea", name: "KREA", test: /^krea/i },
  { id: "stability", name: "Stability AI", test: /^stability ai/i },
  { id: "elevenlabs", name: "ElevenLabs", test: /^elevenlabs/i },
  { id: "adobe", name: "Adobe", test: /^adobe/i },
  { id: "figma", name: "Figma", test: /^figma/i },
  { id: "blender", name: "Blender", test: /^blender (news|\(youtube\))$/i },
  { id: "unreal", name: "Unreal Engine", test: /^unreal engine/i },
  // laboratori e aziende dell'AI
  { id: "openai", name: "OpenAI", test: /^openai/i, platforms: MEDIA },
  { id: "anthropic", name: "Anthropic", test: /^anthropic/i, platforms: MEDIA },
  { id: "deepmind", name: "Google DeepMind", test: /deepmind/i, platforms: MEDIA },
  { id: "google-research", name: "Google Research", test: /^google (research|ai)/i, platforms: MEDIA },
  { id: "meta", name: "Meta AI", test: /^(ai at meta|engineering at meta)/i, platforms: MEDIA },
  { id: "microsoft", name: "Microsoft Research", test: /^microsoft research/i, platforms: MEDIA },
  { id: "nvidia", name: "NVIDIA", test: /^nvidia/i, platforms: MEDIA },
  { id: "huggingface", name: "Hugging Face", test: /^hugging face( blog| \(youtube\))/i, platforms: MEDIA },
  { id: "mistral", name: "Mistral AI", test: /^mistral ai/i, platforms: MEDIA },
  // autori e programmi con più canali
  { id: "karpathy", name: "Andrej Karpathy", test: /^andrej karpathy/i },
  { id: "lex", name: "Lex Fridman", test: /^lex fridman/i },
  { id: "dwarkesh", name: "Dwarkesh Patel", test: /^dwarkesh/i },
  { id: "mlst", name: "Machine Learning Street Talk", test: /^machine learning street talk/i },
  { id: "langchain", name: "LangChain", test: /^langchain/i },
  { id: "nate", name: "Nate B Jones", test: /nate('s newsletter| b jones)/i },
  { id: "a16z", name: "a16z", test: /^(a16z|ai \+ a16z)/i },
  { id: "lenny", name: "Lenny Rachitsky", test: /^lenny's/i },
  { id: "bigtech", name: "Big Technology", test: /^big technology/i },
];

/*
  Per ogni area: gli id delle organizzazioni (sopra) e i nomi esatti delle fonti singole, in ordine di importanza.
  Una voce può comparire in più aree: nella schermata si vede una volta sola, nella prima area scelta.
*/
const AREA_LISTS: Record<Exclude<AreaKey, "more">, string[]> = {
  imagesDesign: [
    "midjourney", "stability", "krea", "adobe", "figma", "Creative Bloq", "Abduzeedo", "Smashing Magazine", "UX Collective",
    "Nielsen Norman Group", "Design Week", "Fast Company: design", "Stable Diffusion Art", "Olivio Sarikas", "Sebastian Kamph",
    "Nerdy Rodent", "pixaroma", "PetaPixel", "Fstoppers", "DPReview", "Hyperallergic", "ARTnews", "Dezeen", "Designboom", "ArchDaily",
    "The Architect's Newspaper", "Parametric Architecture", "Dive Club (design)", "UX Tigers (Jakob Nielsen)", "Luke Wroblewski", "CSS-Tricks",
    "fal.ai Blog", "Replicate Blog", "ComfyUI", "ComfyUI Desktop", "InvokeAI", "SwarmUI", "Krita AI Diffusion", "Diffusers", "WWD", "Fashionista", "blender",
  ],
  videoFilm: [
    "runway", "luma", "blender", "unreal", "Theoretically Media", "Curious Refuge", "MattVidPro AI", "Corridor Crew", "CG Channel",
    "80 Level", "Cartoon Brew", "befores & afters", "fxguide", "Motionographer", "No Film School", "BlenderNation", "Blender Guru",
    "Deadline", "The Hollywood Reporter", "Variety", "IndieWire", "TheWrap", "Unity Blog", "Game Developer", "GamesIndustry.biz",
    "PocketGamer.biz", "UploadVR", "Road to VR", "Netflix Tech Blog", "adobe",
  ],
  audioWriting: [
    "elevenlabs", "Synthtopia", "Music Business Worldwide", "Music Ally", "Digital Music News", "CDM Create Digital Music", "MusicRadar",
    "whisper.cpp", "Publishers Weekly", "Jane Friedman", "Adweek", "Digiday", "Search Engine Journal", "Search Engine Roundtable",
  ],
  everydayTools: [
    "openai", "anthropic", "One Useful Thing (Ethan Mollick)", "Ben's Bites", "The Rundown AI", "Matt Wolfe", "The AI Advantage", "Futurepedia",
    "Prompt Engineering", "Zapier Blog", "Creator Economy (Peter Yang)", "Last Week in AI", "The AI Daily Brief", "The Daily AI Show", "AI Inside",
    "ZDNET: AI", "Greg Isenberg", "Artificial Ignorance", "nate", "David Ondrej", "All About AI", "Open WebUI", "Jan", "AnythingLLM",
  ],
  buildAutomate: [
    "anthropic", "openai", "Claude Code", "OpenAI Codex", "Gemini CLI", "GitHub Blog: AI e ML", "Vercel Blog", "Simon Willison", "Fireship",
    "Cole Medin", "IndyDevDan", "AI Jason", "Riley Brown", "n8n", "Dify", "Flowise", "Langflow", "Aider", "Cline", "Continue", "OpenHands",
    "Goose", "Roo Code", "Qwen Code", "Elevate (Addy Osmani)", "Martin Fowler", "The Pragmatic Engineer", "InfoWorld", "The New Stack",
    "InfoQ: AI, ML e dati", "Cloudflare Blog: AI", "Latent Space", "Google for Developers", "Hamel Husain", "Eugene Yan", "Max Woolf (minimaxir)",
    "Answer.AI", "huggingface",
  ],
  models: [
    "openai", "anthropic", "deepmind", "meta", "mistral", "huggingface", "microsoft", "nvidia", "google-research", "The Keyword (Google)",
    "Microsoft Official Blog", "Microsoft Source: AI", "IBM Research Blog", "Salesforce AI Research", "Allen Institute for AI", "PyTorch Blog",
    "Together AI Blog", "Databricks Blog", "AWS Machine Learning Blog", "Apple Machine Learning Research", "karpathy", "Ahead of AI (Sebastian Raschka)",
    "Interconnects (Nathan Lambert)", "Yannic Kilcher", "Two Minute Papers", "AI Explained", "3Blue1Brown", "StatQuest", "DeepLearning.AI", "fast.ai",
    "Jeremy Howard", "Umar Jamil", "mlst", "Mixture of Experts (IBM)", "Ollama", "llama.cpp", "Transformers", "PyTorch", "Unsloth", "MLX",
    "Mozilla.ai Blog", "TestingCatalog", "MarkTechPost", "Unite.AI", "Import AI", "Towards Data Science", "KDnuggets", "Machine Learning Mastery",
    "Analytics Vidhya", "Sam Witteveen", "Matthew Berman", "Wes Roth", "bycloud", "AI Coffee Break with Letitia", "sentdex", "lex", "dwarkesh",
    "Hacker News", "The TWIML AI Podcast", "Practical AI", "Eye on AI", "Super Data Science", "Gradient Dissent", "Data Skeptic", "The Cognitive Revolution", "No Priors",
  ],
  agentsRobots: [
    "langchain", "LlamaIndex", "LangGraph", "CrewAI", "smolagents", "OpenAI Agents SDK", "Claude Agent SDK Python", "Google ADK", "Pydantic AI", "DSPy",
    "Semantic Kernel", "MCP Python SDK", "MCP TypeScript SDK", "Robohub", "The Robot Report", "IEEE Spectrum: robotica", "NVIDIA Developer",
  ],
  research: [
    "deepmind", "google-research", "microsoft", "Berkeley AI Research (BAIR) Blog", "CMU Machine Learning Blog", "MIT News: intelligenza artificiale",
    "Nature: machine learning", "Nature (news e ricerca)", "Quanta Magazine", "Epoch AI", "METR", "Hugging Face Daily Papers (non ufficiale)",
    "Two Minute Papers", "Allen Institute for AI", "Science News", "ScienceDaily: AI", "Phys.org: machine learning e AI", "TechXplore: machine learning e AI",
    "MIT Technology Review: AI", "The Conversation: AI", "New Scientist: tecnologia", "The Quantum Insider", "Stanford Online", "AI Snake Oil",
    "Gary Marcus", "Alignment Forum", "Import AI", "Andrej Karpathy",
  ],
  infra: [
    "nvidia", "NVIDIA Technical Blog", "Data Center Dynamics", "Tom's Hardware", "DigiTimes Asia", "Databricks Blog", "AWS Machine Learning Blog",
    "Together AI Blog", "Weights & Biases", "vLLM", "SGLang", "The Register: AI e ML", "SiliconANGLE: AI", "Cloudflare Blog: AI",
  ],
  businessFinance: [
    "Crunchbase News", "Sifted", "EU-Startups", "Tech.eu", "Y Combinator (YouTube)", "a16z", "Sequoia Capital (YouTube)", "Not Boring",
    "Stratechery (articoli gratuiti)", "Benedict Evans", "Exponential View", "Air Street Press", "lenny", "Finextra", "Banking Dive", "Insurance Journal",
    "Retail Dive", "Modern Retail", "HousingWire", "CX Today", "MarTech", "Marketing Dive", "Bloomberg Technology", "CNBC Technology", "bigtech",
    "Tomasz Tunguz", "Benn Stancil", "Possible (Reid Hoffman)", "Unsupervised Learning (Redpoint)", "The MAD Podcast (Matt Turck)", "Fast Company: tecnologia",
  ],
  educationWork: [
    "EdSurge", "Inside Higher Ed", "HR Dive", "One Useful Thing (Ethan Mollick)", "The Conversation: AI", "Stanford Online", "DeepLearning.AI",
    "Me, Myself, and AI (MIT Sloan)", "lenny",
  ],
  healthScience: [
    "STAT", "Fierce Healthcare", "BioPharma Dive", "NASA: notizie", "SpaceNews", "Space.com", "Nature (news e ricerca)", "Science News", "ScienceDaily: AI",
    "Quanta Magazine",
  ],
  mediaCulture: [
    "Nieman Lab", "Poynter", "Columbia Journalism Review", "Press Gazette", "404 Media", "Platformer", "Rest of World", "Skift", "Hyperallergic", "ARTnews",
    "The Decoder", "The Verge: AI", "WIRED: AI", "Ars Technica: AI", "TechCrunch AI",
  ],
  industryMobility: [
    "Manufacturing Dive", "Supply Chain Dive", "FreightWaves", "Electrek", "Light Reading", "The Robot Report", "Utility Dive",
  ],
  energyClimate: [
    "Carbon Brief", "Canary Media", "Utility Dive", "AgFunder News", "Electrek", "Data Center Dynamics",
  ],
  lawGov: [
    "Artificial Lawyer", "Above the Law", "Nextgov", "FedScoop", "Defense One", "Breaking Defense", "War on the Rocks", "Krebs on Security",
    "BleepingComputer", "The Hacker News", "Dark Reading", "SecurityWeek", "Bruce Schneier", "Forum PA", "Cybersecurity360",
  ],
  ethicsRisks: [
    "AI Safety Newsletter", "Future of Life Institute", "Partnership on AI", "AI Snake Oil", "Gary Marcus", "404 Media", "Your Undivided Attention",
    "80,000 Hours Podcast", "Bellingcat", "FactCheck.org", "Astral Codex Ten", "Don't Worry About the Vase (Zvi)", "Alignment Forum", "METR",
    "The Artificial Intelligence Show", "The TED AI Show",
  ],
  rulesRights: [
    "EU AI Act Newsletter", "EFF: Deeplinks", "noyb", "AlgorithmWatch", "CSET (Georgetown)", "EPIC", "Creative Commons",
    "Commissione europea: strategia digitale", "Politico Europe: tecnologia", "Techdirt", "Hyperdimensional (Dean Ball)",
  ],
  regions: [
    "AI4Business", "Italian Tech (Repubblica)", "Punto Informatico", "HDblog", "Webnews", "Tom's Hardware Italia", "Futuro Prossimo", "ANSA: ultima ora",
    "Agenda Digitale", "EconomyUp", "ZeroUno", "Digital4", "Innovation Post", "StartupItalia", "Il Post: tecnologia", "Sky TG24: tecnologia",
    "Tech Princess", "SmartWorld", "Macitynet", "Key4biz", "AGI: innovazione", "DDay.it", "Corriere: tecnologia", "Il Sole 24 Ore: tecnologia",
    "Startupbusiness", "Corriere Comunicazioni", "Euronews: Next", "Le Monde: Pixels", "The Next Web", "Tech.eu", "EU-Startups",
    "South China Morning Post: tecnologia", "ChinaTalk", "DigiTimes Asia", "NYT Technology", "Washington Post: tecnologia",
  ],
};

export type FeaturedMatch = {
  id: string;
  name: string;
  areas: AreaKey[];
  rank: Partial<Record<AreaKey, number>>; // posizione nell'elenco di ciascuna area (serve a tenere l'ordine per importanza)
  sources: SourceInfo[];
};

const orgById = new Map(FEATURED_ORGS.map((o) => [o.id, o]));

/**
 * Abbina le fonti reali alle voci degli elenchi; scarta quelle che non esistono.
 * Il risultato è senza doppioni (una voce in più aree ha tutte le sue aree in `areas`),
 * con la posizione di ogni voce in ciascun elenco (`rank`).
 */
export function matchFeatured(sources: SourceInfo[]): FeaturedMatch[] {
  const byName = new Map(sources.map((s) => [s.name.toLowerCase(), s]));
  const out = new Map<string, FeaturedMatch>();
  for (const area of AREAS.map((a) => a.key)) {
    const list = AREA_LISTS[area] ?? [];
    for (const [pos, key] of list.entries()) {
      const org = orgById.get(key);
      let id: string;
      let name: string;
      let found: SourceInfo[];
      if (org) {
        id = org.id;
        name = org.name;
        found = sources.filter((s) => org.test.test(s.name) && (org.platforms ?? ([s.platform] as Platform[])).includes(s.platform));
      } else {
        const s = byName.get(key.toLowerCase());
        id = `src:${key.toLowerCase()}`;
        name = s?.name ?? key;
        found = s ? [s] : [];
      }
      if (found.length === 0) continue;
      const have = out.get(id);
      if (have) {
        if (!have.areas.includes(area)) have.areas.push(area);
        have.rank[area] = pos;
      } else {
        out.set(id, { id, name, areas: [area], rank: { [area]: pos }, sources: found });
      }
    }
  }
  return [...out.values()];
}

export type FeaturedSection = { area: AreaKey; items: FeaturedMatch[] };

/** Le sezioni da mostrare per le aree scelte: ogni voce compare una volta, nella prima area scelta in cui sta. */
export function sectionsFor(all: FeaturedMatch[], chosen: AreaKey[]): FeaturedSection[] {
  const set = new Set(chosen);
  const sections: FeaturedSection[] = [];
  const seen = new Set<string>();
  for (const { key: area } of AREAS) {
    if (!set.has(area)) continue;
    const items = all
      .filter((m) => m.areas.includes(area) && !seen.has(m.id))
      .sort((a, b) => (a.rank[area] ?? 0) - (b.rank[area] ?? 0));
    items.forEach((m) => seen.add(m.id));
    if (items.length) sections.push({ area, items });
  }
  return sections;
}
