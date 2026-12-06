#!/usr/bin/env python3
"""
音效库：用户提供的「棋类搞笑音效合集」（喜剧拟音 + 中文喊话，mixed 混合条）。

- 每个事件 1 条主音效 + 1~2 条备选（下方 DROP 里去掉了台词不合适的备选），播放时随机挑一条；
- 关掉「语音」时改播同事件的纯拟音（foley）。

输入：apps/web/public/sounds/{xq,ch}/*.mp3 与 tools/sfx/events.json（事件、台词、文件名）
输出：
  apps/web/src/lib/sfxBank.ts                              网页版
  android/qilian/src/main/java/com/qilian/tv/game/SfxBank.kt  App
  android/qilian/src/main/res/raw/{xq,ch}_*.mp3             App 资源
"""
import json, os, shutil, glob

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SND = os.path.join(ROOT, 'apps/web/public/sounds')
events = json.load(open(os.path.join(ROOT, 'tools/sfx/events.json'), encoding='utf-8'))

DROP = {
    'xq_mix_double_check_alt2',   # “双杀将”不通顺
    'ch_mix_castle_long_alt',     # “王后翼易位”说法不对（应为后翼）
    'ch_mix_stalemate_alt',       # “和棋困死”不准确
    'ch_mix_place_alt2',          # “定音”不贴切
}

FOLEY = {
    'xiangqi': {
        'move_king': 'king', 'move_advisor': 'advisor', 'move_elephant': 'elephant', 'move_horse': 'horse',
        'move_rook': 'rook', 'move_cannon_fire': 'cannon', 'move_cannon_setup': 'cannon_setup',
        'move_pawn': 'pawn_roll', 'pawn_cross_river': 'pawn_river', 'capture': 'capture',
        'capture_rook': 'capture', 'capture_cannon': 'cannon', 'capture_horse': 'capture',
        'capture_pawn': 'capture', 'exchange': 'capture', 'place': 'place', 'select': 'select',
        'cancel_select': 'cancel', 'opponent_move': 'opponent_move', 'check': 'check',
        'double_check': 'double_check', 'respond_check': 'respond_check', 'checkmate': 'mate',
        'undo': 'undo', 'game_start': 'start', 'restart': 'restart', 'win': 'win', 'lose': 'lose',
        'resign': 'resign', 'draw': 'draw', 'draw_offer': 'draw_offer', 'illegal': 'illegal',
        'blocked': 'blocked', 'timeout': 'timeout', 'stalemate': 'stalemate', 'perpetual_check': 'perpetual',
    },
    'chess': {
        'move_king': 'king', 'move_queen': 'queen', 'move_rook': 'rook', 'move_bishop': 'bishop',
        'move_knight': 'knight', 'move_pawn': 'pawn', 'capture': 'capture', 'castle_kingside': 'castle_short',
        'castle_queenside': 'castle_long', 'en_passant': 'en_passant', 'promote_queen': 'promote',
        'promote_other': 'promote', 'check': 'check', 'checkmate': 'mate', 'stalemate': 'stalemate',
        'place': 'place', 'select': 'select', 'cancel_select': 'cancel', 'undo': 'undo', 'game_start': 'start',
        'win': 'win', 'resign': 'resign', 'illegal': 'illegal', 'timeout': 'timeout', 'draw': 'draw',
    },
}

bank = {}
for game, items in events.items():
    prefix = 'xq' if game == 'xiangqi' else 'ch'
    bank[game] = {}
    for e in items:
        clips = [c['id'] for c in e['clips'] if c['id'] not in DROP]
        foley = f"{prefix}_foley_{FOLEY[game][e['event']]}"
        for name in clips + [foley]:
            assert os.path.exists(os.path.join(SND, prefix, name + '.mp3')), name
        bank[game][e['event']] = {
            'name': e['name'],
            'clips': clips,
            'lines': [c['text'] for c in e['clips'] if c['id'] not in DROP],
            'foley': foley,
        }

# 国际象棋包里没有“失败”，借用中国象棋的
bank['chess']['lose'] = dict(bank['xiangqi']['lose'])
bank['chess']['draw_offer'] = dict(bank['xiangqi']['draw_offer'])
bank['chess']['restart'] = dict(bank['xiangqi']['restart'])
bank['chess']['opponent_move'] = dict(bank['xiangqi']['opponent_move'])

ts = ['// 由 tools/sfx/build_bank.py 生成，请勿手改。',
      '// 事件 → 可随机播放的混合音效（主音效 + 备选），以及关闭语音时用的纯拟音。',
      'export const SFX_BANK = ' + json.dumps(bank, ensure_ascii=False, indent=2) + ' as const;', '']
open(os.path.join(ROOT, 'apps/web/src/lib/sfxBank.ts'), 'w', encoding='utf-8').write('\n'.join(ts))

raw = os.path.join(ROOT, 'android/qilian/src/main/res/raw')
for f in glob.glob(os.path.join(raw, 'xq_*.mp3')) + glob.glob(os.path.join(raw, 'ch_*.mp3')):
    os.remove(f)
used = set()
kt = ['package com.qilian.tv.game', '', 'import com.qilian.tv.R', '',
      '// 由 tools/sfx/build_bank.py 生成，请勿手改。', '',
      '/** 一个音效事件：随机挑一条混合音效；关闭语音时播 foley。 */',
      'class SfxEvent(val clips: IntArray, val foley: Int)', '',
      'object SfxBank {']
for game in ('xiangqi', 'chess'):
    kt.append(f'    val {game}: Map<String, SfxEvent> = mapOf(')
    for event, v in bank[game].items():
        prefix = v['foley'][:2]
        ids = ', '.join(f'R.raw.{c}' for c in v['clips'])
        kt.append(f'        "{event}" to SfxEvent(intArrayOf({ids}), R.raw.{v["foley"]}), // {v["name"]}')
        used.update(v['clips']); used.add(v['foley'])
    kt.append('    )')
kt.append('}')
kt.append('')
open(os.path.join(ROOT, 'android/qilian/src/main/java/com/qilian/tv/game/SfxBank.kt'), 'w', encoding='utf-8').write('\n'.join(kt))
for name in used:
    shutil.copy(os.path.join(SND, name[:2], name + '.mp3'), os.path.join(raw, name + '.mp3'))
print(f'{sum(len(v) for v in bank.values())} events, {len(used)} files')
