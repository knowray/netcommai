/* NetCommAI concept guide ("telecom brain").
   A scripted question-and-answer layer for the concept demo. No AI service, no keys, no network calls:
   questions are matched by keyword to a fixed pack of approved answers. Anything outside the pack gets an
   honest "in the real version" reply. Voice in uses the browser's own speech recognition where available;
   answers are shown as text (the site plays only recorded clips, never a synthetic voice). */
(function () {
  'use strict';
  if (window.__ncBrain) return; window.__ncBrain = true;

  const PAGE = (location.pathname.split('/').pop() || 'index.html').replace('.dc.html', '').replace('.html', '') || 'Main';

  /* ---------- The knowledge pack ---------- */
  // k: keywords and phrases (lower case). a: answer. l: links [label, href]. n: suggested follow-ups (ids).
  const PACK = [
    // The group
    { id: 'group', q: 'What does the group sell?', k: ['what do you sell', 'what does the group', 'who are you', 'what do you do', 'about the group', 'overview', 'zhone group', 'three companies', 'what is netcommai'],
      a: 'Three companies, every connection. Zhone builds fibre networks and the software that runs them. NetComm covers places fibre can’t reach (5G fixed wireless, fibre extension) and home Wi-Fi 7. Tellabs runs fibre inside buildings as Optical LAN.',
      l: [['Browse products', 'Products.dc.html'], ['Build a solution', 'Builder.dc.html']], n: ['zhone', 'netcomm', 'tellabs', 'town'] },
    { id: 'town', q: 'How do the pieces fit together?', k: ['fit together', 'how does it fit', 'whole town', 'one vendor', 'end to end', 'all together', 'big picture'],
      a: 'Picture a town. Zhone fibre runs down every street. NetComm 5G fixed wireless covers the farms past the fibre. NetComm fibre extension reuses copper in old apartment blocks. A Wi-Fi 7 gateway serves every home. Tellabs Optical LAN wires the school and hospital. Zhone Xtreme watches over it.',
      l: [['See the whole town in the Playground', 'Map.dc.html?net=Whole%20town']], n: ['rural', 'apartments', 'olan'] },
    { id: 'zhone', q: 'What does Zhone make?', k: ['zhone', 'dzs', 'velocity', 'saber', 'helix'],
      a: 'Zhone (Plano, Texas) makes fibre access: Velocity OLTs at the hub, Helix Wi-Fi 7 ONTs at the home, SABER and O-Series optical transport between towns, and Xtreme software to manage and automate the network.',
      l: [['Zhone products', 'Products.dc.html'], ['zhone.com', 'https://zhone.com']], n: ['olt', 'pon50', 'xtreme'] },
    { id: 'netcomm', q: 'What does NetComm make?', k: ['netcomm', 'nf71', 'ns71', 'aurus', 'auruspro', 'solace', 'latis'],
      a: 'NetComm (Sydney) makes 4G/5G fixed wireless (AurusPRO, Solace through-the-window 5G), fibre extension over copper (Gfast DPU) and Wi-Fi 7 home gateways (NF71 with NS71 mesh satellites). It supplies NBN Co in Australia and carriers worldwide.',
      l: [['NetComm products', 'Products.dc.html'], ['netcomm.com', 'https://netcomm.com']], n: ['fwa', 'gfast', 'wifi7'] },
    { id: 'tellabs', q: 'What does Tellabs make?', k: ['tellabs', 'flexsym', 'panorama', 'ont180', 'olt1150'],
      a: 'Tellabs (Dallas area) makes Optical LAN: fibre to every desk instead of copper cable and a switch in every closet. Its customers include US defence and federal sites, schools, hospitals and hotels, served through certified partners.',
      l: [['Tellabs products', 'Products.dc.html'], ['tellabs.com', 'https://tellabs.com']], n: ['olan', 'federal', 't1'] },
    // Technology
    { id: 'fibre', q: 'Why fibre?', k: ['fibre', 'fiber', 'ftth', 'fttp', 'why fibre', 'why fiber'],
      a: 'Fibre carries internet as light through glass. It’s the fastest and most future-proof connection and lasts decades, so speed upgrades come from changing the boxes at each end, not digging again.',
      l: [['Fibre network in the Playground', 'Map.dc.html']], n: ['pon', 'pon50', 'fwavsfibre'] },
    { id: 'pon', q: 'What is PON?', k: ['pon', 'gpon', 'passive optical', 'splitter', 'split'],
      a: 'PON (passive optical network) splits one fibre from the hub, like a tree, to feed up to about 64 homes, with no powered gear in between. Fewer parts to break, lower running cost.',
      l: [['See it in the Playground', 'Map.dc.html']], n: ['pon50', 'olt', 'xgs'] },
    { id: 'xgs', q: 'What is XGS-PON (10G)?', k: ['xgs', '10g', 'ten gig', 'xgs-pon', 'xgspon', 'xg-pon', 'g10'],
      a: 'XGS-PON is “10G fibre”: 10 Gbps down and 10 Gbps up, shared by the homes on one fibre. The S means symmetric. (XG-PON without the S is the older 10 down / 2.5 up version.)',
      l: [['Zhone Velocity', 'Products.dc.html']], n: ['pon50', 'upgrade'] },
    { id: 'pon50', q: 'What is 50G-PON?', k: ['50g', '50 g', '50g-pon', '50g pon', '50 g pon', '50 gig pon', 'fifty gig', '50 gig', 'next generation pon'],
      a: '50G-PON puts 50 Gbps on one fibre, shared by the homes on that tree. It runs alongside GPON and 10G on the same fibre, each on its own colour of light, so providers upgrade one customer at a time.',
      l: [['Zhone fibre access', 'Products.dc.html']], n: ['upgrade', 'xgs', 'olt'] },
    { id: 'upgrade', q: 'How does the fibre upgrade path work?', k: ['upgrade path', 'upgrade', 'mix and match', 'coexist', 'same fibre', 'future proof', 'future-proof'],
      a: 'Dig once, upgrade by swapping boxes. The fibre and splitters stay. Add a line card at the hub (Zhone Velocity), and give a new home box only to customers who buy the faster plan. GPON, 10G and 50G share the same fibre.',
      l: [['Build a solution', 'Builder.dc.html']], n: ['pon50', 'olt'] },
    { id: 'olt', q: 'What are an OLT and an ONT?', k: ['olt', 'ont', 'onu', 'line terminal', 'network terminal', 'line card'],
      a: 'The OLT is the big box at the provider’s end that lights the fibre. The ONT is the small box at the home or desk. Zhone Velocity and Tellabs make OLTs; Zhone Helix and Tellabs make ONTs.',
      l: [['Products', 'Products.dc.html']], n: ['pon', 'pon50'] },
    { id: 'dwdm', q: 'What is optical transport (DWDM)?', k: ['dwdm', 'optical transport', 'backbone', 'backhaul', 'coherent', 'long distance', '100g', '400g'],
      a: 'DWDM sends many colours of light down one fibre, each carrying its own traffic, over long distances between towns. Zhone SABER and O-Series do this, for example Vianet’s 100G backbone across Northern Ontario.',
      l: [['Zhone optical', 'Products.dc.html']], n: ['zhone', 'rural'] },
    { id: 'fwa', q: 'What is fixed wireless?', k: ['fixed wireless', 'fwa', '5g', '4g', 'lte', 'cbrs', 'antenna', 'tower', 'wisp'],
      a: 'Fixed wireless gives a home internet from a 4G/5G tower through an antenna on the house or window. It reaches rural homes where fibre would cost too much, and can be live in days instead of months. That’s NetComm’s speciality.',
      l: [['Rural network in the Playground', 'Map.dc.html']], n: ['fwavsfibre', 'rural', 'netcomm'] },
    { id: 'fwavsfibre', q: 'Fixed wireless or fibre?', k: ['wireless or fibre', 'wireless or fiber', 'fibre or wireless', 'fiber or wireless', 'which is better', 'versus', ' vs '],
      a: 'Both. Fibre where the homes are close together and it pays; fixed wireless for the edges, live in days. Win the customer on wireless now and move them to fibre later, with the same vendor and the same Wi-Fi 7 box inside.',
      l: [['Build a solution', 'Builder.dc.html']], n: ['rural', 'upgrade'] },
    { id: 'gfast', q: 'What is fibre extension (Gfast)?', k: ['gfast', 'g.fast', 'fibre extension', 'fiber extension', 'fttc', 'dpu', 'copper', 'apartment', 'mdu'],
      a: 'Fibre extension takes fibre to the curb or basement, then runs fast signals over the existing copper phone wire for the last few metres. Apartments get near-fibre speeds without rewiring every unit. NetComm makes the Gfast DPU.',
      l: [['Apartments in the Playground', 'Map.dc.html']], n: ['apartments', 'netcomm'] },
    { id: 'wifi7', q: 'Why Wi-Fi 7?', k: ['wifi', 'wi-fi', 'wifi 7', 'wi-fi 7', 'wifi7', 'gateway', 'router', 'mesh', 'easymesh', 'satellite'],
      a: 'Wi-Fi 7 is the newest home Wi-Fi: faster, steadier, better with many devices. Most “my internet is slow” calls are really Wi-Fi problems, so a good gateway (NetComm NF71 with NS71 mesh, or Zhone Helix) cuts support calls.',
      l: [['Products', 'Products.dc.html']], n: ['coach', 'tr369'] },
    { id: 'tr369', q: 'What are TR-069 and TR-369?', k: ['tr-069', 'tr069', 'tr-369', 'tr369', 'usp', 'remote management', 'manage remotely'],
      a: 'They’re standards that let a provider manage the home gateway remotely: settings, updates, diagnostics. Fixing things remotely avoids sending a technician, which costs roughly $100–200 a visit.',
      l: [['AI services', 'Services.dc.html']], n: ['coach', 'truck'] },
    { id: 'olan', q: 'What is Optical LAN?', k: ['optical lan', 'olan', 'pol', 'passive optical lan', 'in building', 'inside building', 'campus', 'enterprise network'],
      a: 'Optical LAN uses the same PON fibre inside a building instead of copper cable and a switch in every closet. Far less cabling, power and closet space, more secure, and it lasts decades. Tellabs is the group’s Optical LAN brand.',
      l: [['Optical LAN in the Playground', 'Map.dc.html'], ['Tellabs', 'https://tellabs.com']], n: ['federal', 'hotel', 'tellabs'] },
    { id: 'xtreme', q: 'What is Xtreme?', k: ['xtreme', 'sdn', 'orchestration', 'xtremeai', 'network management', 'automation'],
      a: 'Zhone Xtreme is the software that sees and controls the network from one screen, across access, transport and mobile, with open interfaces (NETCONF/YANG, REST). XtremeAI adds AI agents for network operations.',
      l: [['AI agents', 'Agents.dc.html']], n: ['agents', 'support'] },
    { id: 't1', q: 'What are the T1 cards?', k: ['t1', 'ds1', 'transceiver', 'xcvr', 'voice grade', 'uvg', 'legacy', 'copper circuits'],
      a: 'T1 is a 1960s-era digital line (1.544 Mbps, 24 calls) that utilities, transit, 911 and government sites still use for voice, alarms and control. Tellabs sells spare cards today, and those same customers are the ones who will need to move to fibre as carriers retire copper.',
      l: [['Talk to a specialist', 'Handoff.dc.html']], n: ['olan', 'federal'] },
    // Buyers and solutions
    { id: 'rural', q: 'Which products for a rural network?', k: ['rural', 'farm', 'country', 'remote area', 'underserved', 'bead', 'grant', 'small town'],
      a: 'Zhone fibre (Velocity OLT, Helix ONTs) in town, NetComm 5G fixed wireless for the farms, SABER optical to reach the nearest city, and the same Wi-Fi 7 gateway in every home, all on one support line.',
      l: [['Build a rural network', 'Map.dc.html'], ['Solution builder', 'Builder.dc.html']], n: ['funding', 'fwavsfibre'] },
    { id: 'apartments', q: 'What about apartment buildings?', k: ['apartment', 'apartments', 'mdu', 'condo', 'building owner', 'multi dwelling'],
      a: 'Fibre to the basement, then NetComm Gfast fibre extension over the existing copper to each unit, and Wi-Fi 7 inside. Near-fibre speed without rewiring every apartment.',
      l: [['Apartments in the Playground', 'Map.dc.html']], n: ['gfast', 'wifi7'] },
    { id: 'hotel', q: 'Hotels, schools and hospitals?', k: ['hotel', 'school', 'hospital', 'university', 'healthcare', 'education', 'campus', 'office building'],
      a: 'Tellabs Optical LAN: fibre to every room, desk and camera from one central closet. Less cabling and power, central management in Panorama. Reference sites include the Atlanta Marriott Marquis and US school districts.',
      l: [['Optical LAN in the Playground', 'Map.dc.html']], n: ['olan', 'federal'] },
    { id: 'federal', q: 'Government and defence?', k: ['government', 'federal', 'defence', 'defense', 'military', 'dod', 'jitc', 'taa', 'marine', 'veterans'],
      a: 'Tellabs Optical LAN is certified by the US Department of Defense (JITC) and deployed at Marine Corps and Veterans Affairs sites. Sold through certified partners who handle federal buying rules.',
      l: [['Talk to a specialist', 'Handoff.dc.html']], n: ['olan', 't1'] },
    { id: 'isp', q: 'I run a small ISP. Where do I start?', k: ['small isp', 'my isp', 'i run', 'regional provider', 'independent', 'telco', 'operator', 'service provider'],
      a: 'Start with what hurts most: support calls, build speed, funding or churn. Then pick the mix: fibre where it pays, fixed wireless for the edges, Wi-Fi 7 in every home. Tell the solution builder your network and goal.',
      l: [['Solution builder', 'Builder.dc.html'], ['AI services', 'Services.dc.html']], n: ['funding', 'coach', 'support'] },
    { id: 'funding', q: 'Can you help with funding and grants?', k: ['funding', 'grant', 'bead', 'crtc', 'ubf', 'subsidy', 'compliance', 'report'],
      a: 'In the full version, NetCommAI drafts grant and compliance paperwork (BEAD in the US, CRTC in Canada) from your network data, with before-and-after coverage maps. People review everything before it’s sent.',
      l: [['AI services', 'Services.dc.html']], n: ['rural', 'isp'] },
    // AI services and site
    { id: 'coach', q: 'What is the Home Wi-Fi Coach?', k: ['wifi coach', 'wi-fi coach', 'coach', 'slow wifi', 'slow internet', 'wifi is slow', 'wi-fi is slow', 'internet is slow', 'slow', 'too many devices', 'devices connected', 'quiet hours', 'rogue', 'bandwidth hog', 'nps'],
      a: 'A concept add-on for the gateways. It shows the household what’s connected (“7 devices online”) and what’s hogging the speed, suggests simple fixes, and alerts if a device sends lots of data when nobody’s home (“Was this you?”). Fewer support calls, better NPS, natural upsells.',
      l: [['AI services', 'Services.dc.html']], n: ['wifi7', 'tr369', 'security'] },
    { id: 'security', q: 'Can it spot a hacked device?', k: ['security', 'hacked', 'malware', 'backdoor', 'data leaving', 'uploading', 'suspicious'],
      a: 'That’s the Quiet Hours watchdog idea: the gateway learns a home’s normal pattern and asks “Your laptop sent 4 GB at 3 a.m. Was this you?” A tap on No blocks that device until it’s checked. It uses traffic amounts only, never content, and the customer opts in.',
      l: [['AI services', 'Services.dc.html']], n: ['coach'] },
    { id: 'support', q: 'How does AI help with support?', k: ['support', 'troubleshoot', 'outage', 'down', 'not working', 'fault', 'help desk', 'helpdesk'],
      a: 'In the Support playground, cut a link and watch the agent detect it, diagnose the cause, propose a fix, wait for a person to approve, then confirm with customers. In real life: fewer calls and faster fixes.',
      l: [['Support playground', 'Map.dc.html']], n: ['truck', 'agents'] },
    { id: 'truck', q: 'How do we cut truck rolls?', k: ['truck roll', 'truck', 'technician visit', 'site visit', 'field'],
      a: 'Fix it remotely first: gateway diagnostics over TR-369, a Wi-Fi coach the customer can follow, and AI case summaries so the first visit fixes it. The field assistant writes the job report from a technician’s photos and voice notes.',
      l: [['Field assistant', 'Tech.dc.html']], n: ['tr369', 'coach'] },
    { id: 'agents', q: 'What AI agents are there?', k: ['agent', 'agents', 'ai agent', 'build an agent', 'automation'],
      a: 'Business agents from NetCommAI (sales, marketing, proposals, support briefs) and network agents from Zhone XtremeAI. Every agent is tried in the Playground first, and nothing goes live without the team’s approval.',
      l: [['AI agents', 'Agents.dc.html'], ['Build an agent', 'Map.dc.html']], n: ['support', 'marketing'] },
    { id: 'marketing', q: 'Can it help with marketing?', k: ['marketing', 'campaign', 'post', 'social', 'newsletter', 'content'],
      a: 'It turns real front-door questions into campaigns and posts, in each market’s compliance terms, and marketing reviews before anything goes out. Try it in the Marketing playground.',
      l: [['Marketing playground', 'Map.dc.html']], n: ['sales', 'agents'] },
    { id: 'sales', q: 'Can it help sales?', k: ['sales', 'lead', 'leads', 'crm', 'funnel', 'tender', 'rfp', 'proposal', 'quote'],
      a: 'It scores leads, drafts follow-ups and tender answers from submissions that won before, and keeps the CRM up to date. The sales team sets the rules and sends every message.',
      l: [['Sales playground', 'Map.dc.html'], ['For our teams', 'Teams.dc.html']], n: ['marketing', 'specialist'] },
    { id: 'playground', q: 'What can I try in the Playground?', k: ['playground', 'what can i try', 'try', 'play', 'simulate', 'demo'],
      a: 'Six playgrounds: build a network, support and troubleshooting, marketing, sales, build an agent, and AI agents for business. Everything runs on a simulated copy, and nothing touches a live network.',
      l: [['Open the Playground', 'Map.dc.html']], n: ['rural', 'support', 'agents'] },
    { id: 'training', q: 'Is there training?', k: ['training', 'course', 'learn', 'certification', 'certificate', 'academy'],
      a: 'The Academy has four tracks: product courses on each company’s site (such as the Tellabs Optical LAN certification), selling the whole group, AI for ISP teams, and a fast start for new people.',
      l: [['Open the Academy', 'Academy.dc.html']], n: ['group'] },
    { id: 'specialist', q: 'Talk to a specialist', k: ['specialist', 'talk to someone', 'human', 'person', 'sales rep', 'contact', 'call me', 'price', 'pricing', 'cost', 'quote'],
      a: 'Happy to. Everything you’ve asked goes with you, so the specialist starts where you left off. Pricing and availability always come from a person.',
      l: [['Talk to a specialist', 'Handoff.dc.html']], n: [] },
    { id: 'demo', q: 'Is this real?', k: ['is this real', 'is this ai', 'are you real', 'concept', 'how does this work', 'who built'],
      a: 'This is a concept demo with sample data. This guide answers from a fixed set of approved notes. The real NetCommAI would answer from the group’s own approved material, around the clock, and hand off to the right person.',
      l: [['Same sites, working harder', 'Today.dc.html']], n: ['group', 'playground'] }
  ];
  const BY = {}; PACK.forEach((e) => { BY[e.id] = e; });

  const STARTERS = {
    Map: ['playground', 'rural', 'support', 'pon50', 'agents', 'fwavsfibre'],
    Main: ['group', 'rural', 'olan', 'coach', 'specialist'],
    Products: ['olt', 'wifi7', 'fwa', 'olan'],
    Builder: ['rural', 'apartments', 'hotel', 'isp'],
    Services: ['coach', 'funding', 'support', 'marketing'],
    Academy: ['training', 'pon', 'fwa', 't1'],
    _: ['group', 'playground', 'coach', 'specialist']
  };

  /* ---------- Matching ---------- */
  function norm(s) { return (' ' + String(s || '').toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9.+\- ]+/g, ' ').replace(/\s+/g, ' ') + ' '); }
  function score(text, e) {
    let s = 0;
    for (const k of e.k) {
      const key = norm(k);
      if (text.indexOf(key) >= 0) s += 1 + key.trim().split(' ').length * 1.5;
    }
    if (text.indexOf(norm(e.q)) >= 0) s += 6;
    return s;
  }
  function answer(q) {
    const t = norm(q);
    const ranked = PACK.map((e) => ({ e, s: score(t, e) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    if (!ranked.length || ranked[0].s < 2.5) return null;
    return { e: ranked[0].e, more: ranked.slice(1, 3).map((x) => x.e.id) };
  }

  /* ---------- UI ---------- */
  const css = [
    '.ncb-launch{position:fixed;right:20px;bottom:64px;z-index:2147483000;font:600 14px Inter,sans-serif;color:#06142B;background:#19C3E6;border:none;border-radius:999px;padding:10px 16px;cursor:pointer;box-shadow:0 6px 22px rgba(6,20,43,.35),0 0 14px rgba(25,195,230,.5);display:flex;align-items:center;gap:8px}',
    '.ncb-launch:hover{background:#4FD8F5}',
    '.ncb-nudge{position:fixed;right:20px;bottom:112px;z-index:2147483000;max-width:260px;font:13px/1.4 Inter,sans-serif;color:#E2EAF6;background:#0B2148;border:1.5px solid #19C3E6;border-radius:14px;padding:10px 12px;box-shadow:0 8px 26px rgba(0,0,0,.35);cursor:pointer}',
    '.ncb-panel{position:fixed;right:20px;bottom:20px;z-index:2147483001;width:390px;max-height:min(640px,calc(100vh - 40px));display:none;flex-direction:column;font-family:Inter,sans-serif;color:#E2EAF6;background:#06142B;border:1.5px solid #19C3E6;border-radius:20px;box-shadow:0 18px 50px rgba(0,0,0,.5),0 0 24px rgba(25,195,230,.25);overflow:hidden}',
    '.ncb-panel.open{display:flex}',
    '.ncb-panel.ncb-home{position:absolute;right:auto;bottom:auto;max-height:520px}',
    '.ncb-hd{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;border-bottom:1px solid #1C3B6B}',
    '.ncb-hd b{font:700 16px "Space Grotesk",sans-serif;color:#fff}.ncb-hd b span{color:#19C3E6}',
    '.ncb-hd small{display:block;font-size:11px;color:#8FA3C2;font-weight:500}',
    '.ncb-x{background:none;border:none;color:#8FA3C2;font-size:18px;cursor:pointer;padding:4px 8px}',
    '.ncb-log{flex:1;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px}',
    '.ncb-me{align-self:flex-end;max-width:85%;background:#19C3E6;color:#06142B;font-size:13.5px;border-radius:14px 14px 4px 14px;padding:8px 11px}',
    '.ncb-ai{align-self:flex-start;max-width:92%;background:#0B2148;border:1px solid #1C3B6B;font-size:13.5px;line-height:1.45;border-radius:14px 14px 14px 4px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}',
    '.ncb-ai .ncb-src{font-size:10.5px;color:#8FA3C2;letter-spacing:.3px}',
    '.ncb-links{display:flex;flex-wrap:wrap;gap:6px}',
    '.ncb-links a{font-size:12.5px;font-weight:600;color:#06142B;background:#7FE3F7;border-radius:999px;padding:4px 10px;text-decoration:none}',
    '.ncb-chips{display:flex;flex-wrap:wrap;gap:6px}',
    '.ncb-chips button{font:500 12px Inter,sans-serif;color:#C9D6EA;background:rgba(255,255,255,.06);border:1px solid rgba(79,216,245,.45);border-radius:999px;padding:4px 9px;cursor:pointer;text-align:left}',
    '.ncb-chips button:hover{background:rgba(25,195,230,.25);color:#fff}',
    '.ncb-in{display:flex;align-items:center;gap:6px;padding:10px 12px;border-top:1px solid #1C3B6B}',
    '.ncb-in input{flex:1;min-width:0;background:#0F2A55;border:1.5px solid #19C3E6;border-radius:20px;padding:9px 14px;color:#fff;font:14px Inter,sans-serif;outline:none}',
    '.ncb-in button{width:36px;height:36px;border-radius:50%;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
    '.ncb-mic{background:rgba(255,255,255,.08)}.ncb-mic.on{background:#2BD47D}',
    '.ncb-send{background:#19C3E6}',
    '.ncb-ft{font-size:10.5px;color:#8FA3C2;text-align:center;padding:0 12px 10px}',
    '@media (max-width:767px){.ncb-panel{right:8px;left:8px;width:auto;bottom:8px}.ncb-launch{right:12px;bottom:70px}.ncb-nudge{display:none}}'
  ].join('\n');

  let panel, log, input, micBtn, launch;
  function el(tag, cls, html) { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; }
  function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
  function linkHtml(l) {
    const ext = /^https?:/.test(l[1]);
    return '<a href="' + esc(l[1]) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') + '>' + esc(l[0]) + (ext ? ' ↗' : ' →') + '</a>';
  }
  function chips(ids, label) {
    const wrap = el('div', 'ncb-chips');
    if (label) wrap.appendChild(el('span', null, '<span style="font-size:11px;color:#8FA3C2;width:100%">' + label + '</span>'));
    ids.filter((id) => BY[id]).forEach((id) => {
      const b = el('button'); b.type = 'button'; b.textContent = BY[id].q;
      b.addEventListener('click', () => ask(BY[id].q, id));
      wrap.appendChild(b);
    });
    return wrap;
  }
  function scroll() { log.scrollTop = log.scrollHeight; }
  function say(html, ids, label) {
    const b = el('div', 'ncb-ai', html);
    if (ids && ids.length) b.appendChild(chips(ids, label));
    log.appendChild(b); scroll();
  }
  function ask(q, forceId, home) {
    q = String(q || '').trim(); if (!q) return;
    open();
    if (home) placeHome(); 
    log.appendChild(el('div', 'ncb-me', esc(q))); scroll();
    const r = forceId ? { e: BY[forceId], more: [] } : answer(q);
    setTimeout(() => {
      if (!r) {
        say('Good question. In the real version, I’d answer that from the group’s approved material, or hand it to the right specialist. In this demo I know the products, the technology and the Playground. Try one of these:' +
          '<div class="ncb-links">' + linkHtml(['Talk to a specialist', 'Handoff.dc.html']) + '</div>', (STARTERS[PAGE] || STARTERS._).slice(0, 4));
        return;
      }
      const e = r.e;
      const next = Array.from(new Set([...(e.n || []), ...r.more])).filter((id) => id !== e.id).slice(0, 3);
      say('<div>' + esc(e.a) + '</div>' + (e.l && e.l.length ? '<div class="ncb-links">' + e.l.map(linkHtml).join('') + '</div>' : '') +
        '<div class="ncb-src">Concept demo · from approved notes</div>', next, next.length ? 'Ask next' : '');
    }, 350);
  }
  // Home page (desktop): show the answer right under the lower centre panel (Next steps), below the circle.
  function placeHome() {
    if (document.documentElement.classList.contains('nc-m')) return;
    const anc = document.querySelector('[style*="left:467px;top:660px"]') || document.querySelector('[style*="left:477px;top:570px"]');
    if (!anc) return;
    const r = anc.getBoundingClientRect();
    panel.classList.add('ncb-home');
    panel.style.top = Math.round(r.bottom + window.scrollY + 12) + 'px';
    panel.style.left = Math.round(r.left + window.scrollX + r.width / 2 - panel.offsetWidth / 2) + 'px';
    let sp = document.querySelector('.ncb-spacer');
    if (!sp) { sp = el('div', 'ncb-spacer'); sp.style.cssText = 'position:absolute;left:0;width:1px;height:1px;pointer-events:none'; document.body.appendChild(sp); }
    const fit = () => { if (!panel.classList.contains('ncb-home')) return; const b = panel.getBoundingClientRect(); sp.style.top = Math.round(b.bottom + window.scrollY + 70) + 'px'; const over = b.bottom - (window.innerHeight - 56); if (over > 0) window.scrollBy({ top: over, behavior: 'smooth' }); };
    setTimeout(fit, 60); setTimeout(fit, 500);
  }
  function unplace() { if (panel) { panel.classList.remove('ncb-home'); panel.style.top = ''; panel.style.left = ''; } const sp = document.querySelector('.ncb-spacer'); if (sp) sp.remove(); }
  function open() {
    if (!panel) build();
    if (!panel.classList.contains('open')) {
      panel.classList.add('open'); launch.style.display = 'none';
      const n = document.querySelector('.ncb-nudge'); if (n) n.remove();
      if (!log.children.length) say(PAGE === 'Map'
        ? 'Welcome to the Playground. Tell me what you want to try (a network, a support case, a campaign, an agent) or ask about any product or technology.'
        : 'Hi, I’m the NetCommAI guide for NetComm, Zhone and Tellabs. Ask about a product, a technology or a project.', STARTERS[PAGE] || STARTERS._, 'Popular questions');
    }
    setTimeout(() => input && input.focus(), 50);
  }
  function close() { unplace(); panel.classList.remove('open'); launch.style.display = 'flex'; stopMic(); }

  let rec = null;
  function stopMic() { if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } } }
  function toggleMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    if (rec) { stopMic(); return; }
    rec = new SR(); rec.lang = 'en-US'; rec.interimResults = true; rec.maxAlternatives = 1;
    micBtn.classList.add('on'); input.placeholder = 'Listening…';
    rec.onresult = (ev) => { let t = ''; for (let i = 0; i < ev.results.length; i++) t += ev.results[i][0].transcript; input.value = t; if (ev.results[ev.results.length - 1].isFinal) { const q = input.value; input.value = ''; ask(q); } };
    rec.onend = () => { rec = null; micBtn.classList.remove('on'); input.placeholder = 'Ask anything…'; };
    rec.onerror = () => { /* onend follows */ };
    try { rec.start(); } catch (e) { rec = null; micBtn.classList.remove('on'); }
  }

  function build() {
    const st = el('style'); st.textContent = css; document.head.appendChild(st);
    panel = el('div', 'ncb-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'NetCommAI guide');
    const hd = el('div', 'ncb-hd', '<div><b>NetComm<span>AI</span> guide</b><small>' + (PAGE === 'Map' ? 'Playground guide · ' : '') + 'NetComm · Zhone · Tellabs</small></div>');
    const x = el('button', 'ncb-x', '✕'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', close); hd.appendChild(x);
    log = el('div', 'ncb-log'); log.setAttribute('aria-live', 'polite');
    const row = el('form', 'ncb-in');
    input = el('input'); input.type = 'text'; input.placeholder = 'Ask anything…'; input.setAttribute('aria-label', 'Your question');
    micBtn = el('button', 'ncb-mic', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7FE3F7" stroke-width="2.4" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M5 11a7 7 0 0 0 14 0"></path><line x1="12" y1="18" x2="12" y2="21"></line></svg>');
    micBtn.type = 'button'; micBtn.setAttribute('aria-label', 'Speak your question'); micBtn.addEventListener('click', toggleMic);
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) micBtn.style.display = 'none';
    const send = el('button', 'ncb-send', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#06142B" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><line x1="4" y1="12" x2="19" y2="12"></line><polyline points="13 6 19 12 13 18"></polyline></svg>');
    send.type = 'submit'; send.setAttribute('aria-label', 'Ask');
    row.append(input, micBtn, send);
    row.addEventListener('submit', (ev) => { ev.preventDefault(); const q = input.value; input.value = ''; ask(q); });
    const ft = el('div', 'ncb-ft', 'Concept demo: answers come from a fixed set of approved notes, not a live AI.');
    panel.append(hd, log, row, ft);
    document.body.appendChild(panel);
  }

  /* ---------- Wiring into the existing pages ---------- */
  function hookCircles() {
    // Home page: the big circle's text box answers on Enter or the search button.
    document.querySelectorAll('[aria-label="Ask NetCommAI"] input[type="text"]').forEach((inp) => {
      if (inp.__ncb) return; inp.__ncb = true;
      inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && inp.value.trim()) { ev.preventDefault(); ev.stopPropagation(); const q = inp.value; inp.value = ''; ask(q, null, true); } }, true);
      const lab = inp.closest('label');
      const btn = lab && lab.querySelector('button[aria-label="Search"]');
      if (btn && !btn.__ncb) { btn.__ncb = true; btn.addEventListener('click', (ev) => { if (inp.value.trim()) { ev.preventDefault(); ev.stopPropagation(); const q = inp.value; inp.value = ''; ask(q, null, true); } }, true); }
    });
    // Playground: the "Describe your goal" field and its search icon open the guide.
    document.querySelectorAll('[aria-label="Playground assistant"] a[aria-label="Search"]').forEach((a) => {
      const field = a.parentElement && a.parentElement.parentElement;
      if (a.__ncb) return; a.__ncb = true;
      a.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); open(); }, true);
      if (field && !field.__ncb) {
        field.__ncb = true; field.style.cursor = 'text'; field.title = 'Describe your goal';
        field.addEventListener('click', (ev) => { if (!ev.target.closest('button')) { ev.stopPropagation(); open(); } }, true);
      }
    });
    // Other pages: the small circle's search icon opens the guide instead of going home.
    if (PAGE !== 'Main' && PAGE !== 'index') {
      document.querySelectorAll('[aria-label="Ask NetCommAI"] a[aria-label="Search"]').forEach((a) => {
        if (a.__ncb) return; a.__ncb = true;
        a.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); open(); }, true);
      });
    }
  }

  function start() {
    if (!panel) build();
    launch = el('button', 'ncb-launch', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#06142B" stroke-width="2.4" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"></path></svg>' + (PAGE === 'Map' ? 'Ask the Playground guide' : 'Ask NetCommAI'));
    launch.type = 'button'; launch.addEventListener('click', open);
    document.body.appendChild(launch);
    hookCircles();
    new MutationObserver(hookCircles).observe(document.body, { childList: true, subtree: true });
    // One gentle nudge on the Playground, once per visit. No repeated interruptions.
    if (PAGE === 'Map') {
      let seen = false; try { seen = sessionStorage.getItem('ncbNudge') === '1'; } catch (e) { /* storage blocked */ }
      if (!seen) setTimeout(() => {
        if (panel.classList.contains('open')) return;
        const n = el('div', 'ncb-nudge', 'Not sure where to start? Tell me what you want to try, and I’ll point you to the right playground.');
        n.addEventListener('click', () => { n.remove(); open(); });
        document.body.appendChild(n);
        try { sessionStorage.setItem('ncbNudge', '1'); } catch (e) { /* storage blocked */ }
        setTimeout(() => n.remove(), 12000);
      }, 20000);
    }
  }
  window.ncAsk = ask;
  window.ncBrainPack = PACK;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
