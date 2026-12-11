// คัดลอกจาก Paper Oracle (js/ui.js oraclePuppetSVG) เพื่อให้อาจารย์เป็นตัวเดียวกันข้ามจักรวาล อย่าแก้ที่นี่ แก้ต้นฉบับแล้วคัดลอกใหม่
  const ORACLE_DEFAULT = { hat: 'hat_none', outfit: 'outfit_classic', glasses: 'glasses_none', trinket: 'trinket_none' };
  /**
   * Paper-cut Oracle bust behind a desk, viewBox 0 0 200 240. Layers: mirror -> outfit -> head ->
   * glasses/necklace -> hat/hair -> desk + trinket. `standalone` adds xmlns + size and uses no
   * external <use>/filters, so the string can be drawn onto the result-card canvas.
   */
  function oraclePuppetSVG(equipped, viewBox, standalone) {
    const eq = Object.assign({}, ORACLE_DEFAULT, equipped || {});
    const ns = standalone ? ' xmlns="http://www.w3.org/2000/svg" width="200" height="240"' : '';
    const vb = viewBox || '0 0 200 240';

    const bgLayer = '<g class="po-layer-bg">' +
      '<path d="M12 232 L12 68 Q12 12 100 12 Q188 12 188 68 L188 232 Z" fill="#C99A3B"/>' +
      '<path d="M100 12 Q188 12 188 68 L188 232 L100 232 Z" fill="#B0832F" opacity="0.45"/>' +
      '<path d="M22 224 L22 72 Q22 22 100 22 Q178 22 178 72 L178 224 Z" fill="#F4ECD8"/>' +
      '<path d="M36 168 L126 30 L146 36 L52 182 Z" fill="#FFFDF6" opacity="0.55"/>' +
      '<path d="M64 186 L154 48 L162 54 L72 192 Z" fill="#FFFDF6" opacity="0.35"/>' +
      '<path d="M22 72 Q22 24 72 22 L46 66 Q30 78 22 96 Z" fill="#8B2626"/>' +
      '<path d="M178 72 Q178 24 128 22 L154 66 Q170 78 178 96 Z" fill="#6E1D1D"/>' +
      '<path d="M100 4 L106 16 L100 24 L94 16 Z" fill="#E0BE6A"/>' +
      '<path d="M100 22 L88 14 L86 22 L96 25 Z M100 22 L112 14 L114 22 L104 25 Z" fill="#C99A3B"/>' +
      '</g>';

    const OUTFITS = {
      outfit_classic: '<path d="M44 198 L54 146 Q68 134 100 134 Q132 134 146 146 L156 198 Z" fill="#8B2626"/>' +
        '<path d="M100 134 Q132 134 146 146 L156 198 L100 198 Z" fill="#6E1D1D" opacity="0.55"/>' +
        '<path d="M84 134 L100 152 L116 134 L122 140 L100 162 L78 140 Z" fill="#C99A3B"/>' +
        '<path d="M100 160 L124 176 L120 198 L100 198 Z" fill="#5A1515" opacity="0.35"/>' +
        '<rect x="97" y="164" width="12" height="3" rx="1.5" fill="#E0BE6A"/>' +
        '<rect x="97" y="176" width="12" height="3" rx="1.5" fill="#E0BE6A"/>',
      outfit_white: '<path d="M44 198 L54 146 Q68 134 100 134 Q132 134 146 146 L156 198 Z" fill="#F4ECD8"/>' +
        '<path d="M100 134 Q132 134 146 146 L156 198 L100 198 Z" fill="#E5DEC9"/>' +
        '<path d="M62 138 L140 198 L112 198 L48 152 Z" fill="#FFFDF6"/>' +
        '<path d="M62 138 L140 198 L134 198 L58 141 Z" fill="#C99A3B" opacity="0.65"/>' +
        '<path d="M84 134 Q100 148 116 134 L112 139 Q100 151 88 139 Z" fill="#D5CCB6"/>',
      outfit_gold: '<path d="M42 198 L52 144 Q68 134 100 134 Q132 134 148 144 L158 198 Z" fill="#C99A3B"/>' +
        '<path d="M100 134 Q132 134 148 144 L158 198 L100 198 Z" fill="#A67B28" opacity="0.55"/>' +
        '<path d="M84 134 L100 176 L116 134 Z" fill="#F4ECD8"/>' +
        '<path d="M96 142 L104 142 L106 176 L100 184 L94 176 Z" fill="#8B2626"/>' +
        '<path d="M84 134 L72 152 L82 156 L78 166 L100 178 Z" fill="#E0BE6A"/>' +
        '<path d="M116 134 L128 152 L118 156 L122 166 L100 178 Z" fill="#B0832F"/>' +
        '<path d="M122 164 L136 164 L132 156 L126 160 Z" fill="#8B2626"/>',
      outfit_cyber: '<path d="M42 198 L50 144 Q68 134 100 134 Q132 134 150 144 L158 198 Z" fill="#3E5C63"/>' +
        '<path d="M100 134 Q132 134 150 144 L158 198 L100 198 Z" fill="#2A4248" opacity="0.6"/>' +
        '<path d="M74 134 L82 122 L92 142 Z M126 134 L118 122 L108 142 Z" fill="#4A6B5D"/>' +
        '<path d="M100 146 L112 162 L100 178 L88 162 Z" fill="#C99A3B"/>' +
        '<path d="M100 152 L106 162 L100 172 L94 162 Z" fill="#3E5C63"/>' +
        '<rect x="66" y="160" width="16" height="3" fill="#E0BE6A"/>' +
        '<rect x="118" y="160" width="16" height="3" fill="#E0BE6A"/>' +
        '<circle cx="64" cy="161.5" r="3" fill="#E0BE6A"/>' +
        '<circle cx="136" cy="161.5" r="3" fill="#E0BE6A"/>',
      outfit_street: '<path d="M44 198 L54 146 Q68 134 100 134 Q132 134 146 146 L156 198 Z" fill="#2A1E1B"/>' +
        '<path d="M100 134 Q132 134 146 146 L156 198 L100 198 Z" fill="#1C1311" opacity="0.5"/>' +
        '<path d="M82 134 Q100 148 118 134 L115 140 Q100 154 85 140 Z" fill="#E5DEC9"/>' +
        '<rect x="82" y="152" width="36" height="34" fill="#8B2626"/>' +
        '<path d="M100 156 L112 169 L100 182 L88 169 Z" fill="#E0BE6A"/>' +
        '<circle cx="100" cy="169" r="4" fill="#2A1E1B"/>'
    };
    const outfitLayer = '<g class="po-layer-outfit">' + (OUTFITS[eq.outfit] || OUTFITS.outfit_classic) + '</g>';

    const headLayer = '<g class="po-layer-head">' +
      '<rect x="88" y="118" width="24" height="22" rx="6" fill="#E5C7A3"/>' +
      '<path d="M88 124 Q100 134 112 124 L112 132 Q100 139 88 132 Z" fill="#C9A67E"/>' +
      '<ellipse cx="66" cy="94" rx="7" ry="10" fill="#E5C7A3"/>' +
      '<ellipse cx="134" cy="94" rx="7" ry="10" fill="#D4B28C"/>' +
      '<path d="M68 86 Q68 54 100 54 Q132 54 132 86 Q132 126 100 128 Q68 126 68 86 Z" fill="#F0D5B3"/>' +
      '<path d="M100 54 Q132 54 132 86 Q132 126 100 128 Z" fill="#DFBE97" opacity="0.5"/>' +
      '<ellipse cx="79" cy="102" rx="6.5" ry="3.5" fill="#C97A6D" opacity="0.28"/>' +
      '<ellipse cx="121" cy="102" rx="6.5" ry="3.5" fill="#C97A6D" opacity="0.28"/>' +
      '<path d="M77 82 Q85 78 92 81 L91 84 Q85 82 78 85 Z" fill="#2A1E1B"/>' +
      '<path d="M108 81 Q115 78 123 82 L122 85 Q115 82 109 84 Z" fill="#2A1E1B"/>' +
      '<ellipse cx="85" cy="91" rx="3.4" ry="4" fill="#2A1E1B"/>' +
      '<ellipse cx="115" cy="91" rx="3.4" ry="4" fill="#2A1E1B"/>' +
      '<circle cx="86" cy="89.5" r="1.1" fill="#F4ECD8"/>' +
      '<circle cx="116" cy="89.5" r="1.1" fill="#F4ECD8"/>' +
      '<path d="M100 88 L104 101 L97 102 Z" fill="#D4B28C"/>' +
      '<path d="M91 111 Q100 116 109 111 L107 114 Q100 118 93 114 Z" fill="#8B2626"/>' +
      '</g>';

    const GLASSES = {
      glasses_none: '',
      glasses_round: '<circle cx="85" cy="91" r="11" fill="#F4ECD8" opacity="0.24"/>' +
        '<circle cx="115" cy="91" r="11" fill="#F4ECD8" opacity="0.24"/>' +
        '<circle cx="85" cy="91" r="11" fill="none" stroke="#C99A3B" stroke-width="2.6"/>' +
        '<circle cx="115" cy="91" r="11" fill="none" stroke="#C99A3B" stroke-width="2.6"/>' +
        '<path d="M96 91 Q100 88 104 91" fill="none" stroke="#C99A3B" stroke-width="2.4"/>' +
        '<path d="M68 89 L74 90 M126 90 L132 89" stroke="#B0832F" stroke-width="2.2"/>',
      glasses_shades: '<path d="M70 84 L96 84 L94 98 Q83 102 72 97 Z" fill="#2A1E1B"/>' +
        '<path d="M104 84 L130 84 L128 97 Q117 102 106 98 Z" fill="#2A1E1B"/>' +
        '<rect x="94" y="86" width="12" height="3.5" fill="#C99A3B"/>' +
        '<path d="M74 86 L82 86 L76 96 L72 96 Z" fill="#F4ECD8" opacity="0.32"/>' +
        '<path d="M108 86 L116 86 L110 96 L106 96 Z" fill="#F4ECD8" opacity="0.32"/>',
      glasses_monocle: '<circle cx="115" cy="91" r="11.5" fill="#E0BE6A" opacity="0.22"/>' +
        '<circle cx="115" cy="91" r="11.5" fill="none" stroke="#C99A3B" stroke-width="2.8"/>' +
        '<path d="M126 95 Q134 114 126 142" fill="none" stroke="#C99A3B" stroke-width="1.8" stroke-dasharray="3 2"/>',
      glasses_amulet: '<g fill="#C99A3B">' +
        '<circle cx="80" cy="134" r="4.2"/><circle cx="84" cy="143" r="4.4"/><circle cx="91" cy="150" r="4.6"/>' +
        '<circle cx="100" cy="153" r="5.2" fill="#E0BE6A"/>' +
        '<circle cx="109" cy="150" r="4.6"/><circle cx="116" cy="143" r="4.4"/><circle cx="120" cy="134" r="4.2"/>' +
        '</g><path d="M100 157 L106 167 L100 175 L94 167 Z" fill="#8B2626"/><circle cx="100" cy="166" r="2.2" fill="#E0BE6A"/>'
    };
    const glassesLayer = '<g class="po-layer-glasses">' + (GLASSES[eq.glasses] || '') + '</g>';

    const HATS = {
      hat_none: '<circle cx="100" cy="44" r="14" fill="#2A1E1B"/>' +
        '<path d="M100 30 A14 14 0 0 1 100 58 Z" fill="#1C1311" opacity="0.5"/>' +
        '<rect x="78" y="42" width="44" height="3.2" rx="1.6" fill="#C99A3B"/>' +
        '<circle cx="122" cy="43.6" r="4" fill="#8B2626"/>' +
        '<path d="M66 86 Q66 50 100 50 Q134 50 134 86 Q128 66 100 66 Q72 66 66 86 Z" fill="#2A1E1B"/>',
      hat_brahmin: '<path d="M66 84 Q68 62 100 62 Q132 62 134 84 L128 74 Q100 68 72 74 Z" fill="#2A1E1B"/>' +
        '<path d="M100 14 L112 46 L88 46 Z" fill="#E0BE6A"/>' +
        '<path d="M100 14 L112 46 L100 46 Z" fill="#C99A3B"/>' +
        '<path d="M74 62 L82 42 L118 42 L126 62 Z" fill="#F4ECD8"/>' +
        '<path d="M100 42 L118 42 L126 62 L100 62 Z" fill="#E5DEC9"/>' +
        '<path d="M68 68 L74 56 L126 56 L132 68 Q100 62 68 68 Z" fill="#8B2626"/>' +
        '<path d="M100 52 L106 62 L100 68 L94 62 Z" fill="#E0BE6A"/>',
      hat_goldcrown: '<path d="M66 84 Q68 60 100 60 Q132 60 134 84 L128 72 Q100 66 72 72 Z" fill="#2A1E1B"/>' +
        '<path d="M68 68 L64 38 L82 52 L100 26 L118 52 L136 38 L132 68 Z" fill="#E0BE6A"/>' +
        '<path d="M100 26 L118 52 L136 38 L132 68 L100 68 Z" fill="#C99A3B" opacity="0.65"/>' +
        '<rect x="68" y="60" width="64" height="9" fill="#8B2626"/>' +
        '<circle cx="100" cy="64.5" r="4" fill="#F4ECD8"/>' +
        '<circle cx="82" cy="64.5" r="2.8" fill="#4A6B5D"/>' +
        '<circle cx="118" cy="64.5" r="2.8" fill="#4A6B5D"/>',
      hat_bucket: '<path d="M68 82 Q70 64 100 64 Q130 64 132 82 Z" fill="#2A1E1B"/>' +
        '<path d="M72 64 L78 40 L122 40 L128 64 Z" fill="#4A6B5D"/>' +
        '<path d="M100 40 L122 40 L128 64 L100 64 Z" fill="#365246" opacity="0.6"/>' +
        '<rect x="74" y="55" width="52" height="6" fill="#C99A3B"/>' +
        '<path d="M56 72 Q100 60 144 72 L138 78 Q100 68 62 78 Z" fill="#4A6B5D"/>' +
        '<path d="M100 63 Q122 65 144 72 L138 78 Q119 71 100 70 Z" fill="#365246" opacity="0.5"/>',
      hat_tinfoil: '<path d="M68 84 Q70 64 100 64 Q130 64 132 84 Z" fill="#2A1E1B"/>' +
        '<path d="M100 18 L134 68 L66 68 Z" fill="#D7DDD9"/>' +
        '<path d="M100 18 L134 68 L100 68 Z" fill="#AEB8B4"/>' +
        '<path d="M100 18 L86 68 L108 68 Z" fill="#EDF2EF" opacity="0.75"/>' +
        '<path d="M62 66 L76 62 L92 67 L110 62 L126 67 L138 65 L134 74 L66 74 Z" fill="#9AA5A1"/>' +
        '<circle cx="100" cy="17" r="4" fill="#C99A3B"/>'
    };
    const hatLayer = '<g class="po-layer-hat">' + (HATS[eq.hat] || HATS.hat_none) + '</g>';

    const TRINKETS = {
      trinket_none: '',
      trinket_cat: '<g transform="translate(132, 166)">' +
        '<path d="M10 38 Q6 18 14 12 L16 4 L22 10 L30 10 L36 4 L38 12 Q46 18 42 38 Z" fill="#F4ECD8"/>' +
        '<path d="M26 10 L36 4 L38 12 Q46 18 42 38 L26 38 Z" fill="#E5DEC9"/>' +
        '<path d="M6 22 Q2 12 10 10 Q15 12 14 24 Z" fill="#F4ECD8"/>' +
        '<rect x="13" y="21" width="26" height="4" fill="#8B2626"/>' +
        '<circle cx="26" cy="25" r="3" fill="#C99A3B"/>' +
        '<circle cx="20" cy="16" r="1.6" fill="#2A1E1B"/>' +
        '<circle cx="32" cy="16" r="1.6" fill="#2A1E1B"/>' +
        '<path d="M24 18 L28 18 L26 20 Z" fill="#8B2626"/></g>',
      trinket_incense: '<g transform="translate(22, 162)">' +
        '<path d="M18 18 Q12 10 18 4 Q24 -2 18 -8" fill="none" stroke="#E5DEC9" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M26 16 Q32 8 26 2" fill="none" stroke="#E5DEC9" stroke-width="2.4" stroke-linecap="round" opacity="0.8"/>' +
        '<rect x="15" y="14" width="2.2" height="16" fill="#C99A3B"/>' +
        '<rect x="21" y="12" width="2.2" height="18" fill="#C99A3B"/>' +
        '<rect x="27" y="15" width="2.2" height="15" fill="#C99A3B"/>' +
        '<circle cx="16.1" cy="14" r="1.6" fill="#8B2626"/>' +
        '<circle cx="22.1" cy="12" r="1.6" fill="#8B2626"/>' +
        '<circle cx="28.1" cy="15" r="1.6" fill="#8B2626"/>' +
        '<path d="M8 28 L36 28 L33 42 L11 42 Z" fill="#C99A3B"/>' +
        '<path d="M22 28 L36 28 L33 42 L22 42 Z" fill="#A67B28" opacity="0.55"/>' +
        '<rect x="6" y="25" width="32" height="4" fill="#E0BE6A"/></g>',
      trinket_phone: '<g transform="translate(136, 152)">' +
        '<circle cx="22" cy="16" r="14" fill="none" stroke="#F4ECD8" stroke-width="4"/>' +
        '<circle cx="22" cy="16" r="14" fill="none" stroke="#C99A3B" stroke-width="1.2" opacity="0.6"/>' +
        '<rect x="15" y="7" width="14" height="22" rx="2" fill="#2A1E1B"/>' +
        '<rect x="17" y="10" width="10" height="16" fill="#3E5C63"/>' +
        '<circle cx="22" cy="14" r="2.2" fill="#8B2626"/>' +
        '<rect x="20.5" y="30" width="3" height="20" fill="#2A1E1B"/>' +
        '<path d="M22 44 L10 54 L14 54 L22 48 L30 54 L34 54 Z" fill="#2A1E1B"/></g>',
      trinket_catgold: '<g transform="translate(132, 166)">' +
        '<path d="M10 38 Q6 18 14 12 L16 4 L22 10 L30 10 L36 4 L38 12 Q46 18 42 38 Z" fill="#E0BE6A"/>' +
        '<path d="M26 10 L36 4 L38 12 Q46 18 42 38 L26 38 Z" fill="#C99A3B"/>' +
        '<path d="M6 22 Q2 12 10 10 Q15 12 14 24 Z" fill="#E0BE6A"/>' +
        '<rect x="13" y="21" width="26" height="4" fill="#8B2626"/>' +
        '<rect x="19" y="27" width="14" height="9" rx="2" fill="#F4ECD8"/>' +
        '<path d="M26 28.5 L29 31.5 L26 34.5 L23 31.5 Z" fill="#8B2626"/>' +
        '<circle cx="20" cy="16" r="1.6" fill="#2A1E1B"/>' +
        '<circle cx="32" cy="16" r="1.6" fill="#2A1E1B"/>' +
        '<path d="M24 18 L28 18 L26 20 Z" fill="#8B2626"/></g>'
    };

    const deskLayer = '<g class="po-layer-desk">' +
      '<rect x="8" y="196" width="184" height="38" fill="#8B2626"/>' +
      '<rect x="100" y="196" width="92" height="38" fill="#6E1D1D" opacity="0.45"/>' +
      '<rect x="8" y="196" width="184" height="5" fill="#C99A3B"/>' +
      '<rect x="8" y="201" width="184" height="3" fill="#2A1E1B" opacity="0.22"/>' +
      '<path d="M20 234 L32 222 L44 234 M156 234 L168 222 L180 234" fill="#C99A3B" opacity="0.5"/>' +
      (TRINKETS[eq.trinket] || '') + '</g>';

    return '<svg' + ns + ' viewBox="' + vb + '" class="oracle-puppet-svg" aria-hidden="true">' +
      bgLayer + outfitLayer + headLayer + glassesLayer + hatLayer + deskLayer + '</svg>';
  }


export const oraclePO = (eq = { glasses: 'glasses_round', trinket: 'trinket_cat' }, vb) => oraclePuppetSVG(eq, vb);
