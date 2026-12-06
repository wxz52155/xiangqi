// 由 tools/sfx/build_bank.py 生成，请勿手改。
// 事件 → 可随机播放的混合音效（主音效 + 备选），以及关闭语音时用的纯拟音。
export const SFX_BANK = {
  "xiangqi": {
    "move_king": {
      "name": "将/帅走子",
      "clips": [
        "xq_mix_king",
        "xq_mix_king_alt",
        "xq_mix_king_alt2"
      ],
      "lines": [
        "帅动！",
        "将一挪！",
        "走将！"
      ],
      "foley": "xq_foley_king"
    },
    "move_advisor": {
      "name": "士/仕走子",
      "clips": [
        "xq_mix_advisor",
        "xq_mix_advisor_alt",
        "xq_mix_advisor_alt2"
      ],
      "lines": [
        "仕护驾！",
        "士上！",
        "护驾！"
      ],
      "foley": "xq_foley_advisor"
    },
    "move_elephant": {
      "name": "象/相飞象",
      "clips": [
        "xq_mix_elephant",
        "xq_mix_elephant_alt",
        "xq_mix_elephant_alt2"
      ],
      "lines": [
        "象飞咯！",
        "大跨一步！",
        "飞咯！"
      ],
      "foley": "xq_foley_elephant"
    },
    "move_horse": {
      "name": "马跳马",
      "clips": [
        "xq_mix_horse",
        "xq_mix_horse_alt",
        "xq_mix_horse_alt2"
      ],
      "lines": [
        "马跳！",
        "跳！",
        "马到！"
      ],
      "foley": "xq_foley_horse"
    },
    "move_rook": {
      "name": "车走子",
      "clips": [
        "xq_mix_rook",
        "xq_mix_rook_alt",
        "xq_mix_rook_alt2"
      ],
      "lines": [
        "车来了！",
        "出车！",
        "横冲！"
      ],
      "foley": "xq_foley_rook"
    },
    "move_cannon_fire": {
      "name": "炮打炮/开炮",
      "clips": [
        "xq_mix_cannon",
        "xq_mix_cannon_alt",
        "xq_mix_cannon_alt2"
      ],
      "lines": [
        "开炮！",
        "隔山打牛！",
        "轰！"
      ],
      "foley": "xq_foley_cannon"
    },
    "move_cannon_setup": {
      "name": "架炮",
      "clips": [
        "xq_mix_cannon_setup",
        "xq_mix_cannon_setup_alt",
        "xq_mix_cannon_setup_alt2"
      ],
      "lines": [
        "架炮！",
        "炮就位！",
        "架上！"
      ],
      "foley": "xq_foley_cannon_setup"
    },
    "move_pawn": {
      "name": "兵/卒拱卒",
      "clips": [
        "xq_mix_pawn",
        "xq_mix_pawn_roll",
        "xq_mix_pawn_alt2"
      ],
      "lines": [
        "卒儿拱上！",
        "小卒子滚过来喽！",
        "卒进！"
      ],
      "foley": "xq_foley_pawn_roll"
    },
    "pawn_cross_river": {
      "name": "卒过河",
      "clips": [
        "xq_mix_pawn_river",
        "xq_mix_pawn_river_alt",
        "xq_mix_pawn_river_alt2"
      ],
      "lines": [
        "过河啦！",
        "过河卒！",
        "杀过河啦！"
      ],
      "foley": "xq_foley_pawn_river"
    },
    "capture": {
      "name": "吃子（通用）",
      "clips": [
        "xq_mix_capture",
        "xq_mix_capture_smug",
        "xq_mix_capture_chomp"
      ],
      "lines": [
        "吃掉！",
        "谢谢款待！",
        "一口闷！"
      ],
      "foley": "xq_foley_capture"
    },
    "capture_rook": {
      "name": "车吃子",
      "clips": [
        "xq_mix_capture_rook",
        "xq_mix_capture_rook_alt",
        "xq_mix_capture_rook_alt2"
      ],
      "lines": [
        "车吃！",
        "车拿下！",
        "横扫！"
      ],
      "foley": "xq_foley_capture"
    },
    "capture_cannon": {
      "name": "炮吃子",
      "clips": [
        "xq_mix_capture_cannon",
        "xq_mix_capture_cannon_alt",
        "xq_mix_capture_cannon_alt2"
      ],
      "lines": [
        "炮打！",
        "隔山打！",
        "炮收！"
      ],
      "foley": "xq_foley_cannon"
    },
    "capture_horse": {
      "name": "马吃子",
      "clips": [
        "xq_mix_capture_horse",
        "xq_mix_capture_horse_alt",
        "xq_mix_capture_horse_alt2"
      ],
      "lines": [
        "马踩！",
        "马吃掉！",
        "踩中！"
      ],
      "foley": "xq_foley_capture"
    },
    "capture_pawn": {
      "name": "兵卒吃子",
      "clips": [
        "xq_mix_capture_pawn",
        "xq_mix_capture_pawn_alt",
        "xq_mix_capture_pawn_alt2"
      ],
      "lines": [
        "卒吃！",
        "小卒立功！",
        "卒拿下！"
      ],
      "foley": "xq_foley_capture"
    },
    "exchange": {
      "name": "兑子",
      "clips": [
        "xq_mix_exchange",
        "xq_mix_exchange_alt",
        "xq_mix_exchange_alt2"
      ],
      "lines": [
        "换就换！",
        "兑了！",
        "互换！"
      ],
      "foley": "xq_foley_capture"
    },
    "place": {
      "name": "落子/出棋（泛用）",
      "clips": [
        "xq_mix_place",
        "xq_mix_place_alt",
        "xq_mix_place_alt2"
      ],
      "lines": [
        "走！",
        "落子！",
        "定！"
      ],
      "foley": "xq_foley_place"
    },
    "select": {
      "name": "选子",
      "clips": [
        "xq_mix_select",
        "xq_mix_select_alt",
        "xq_mix_select_alt2"
      ],
      "lines": [
        "就它！",
        "选这个！",
        "盯住！"
      ],
      "foley": "xq_foley_select"
    },
    "cancel_select": {
      "name": "取消选子",
      "clips": [
        "xq_mix_cancel",
        "xq_mix_cancel_alt",
        "xq_mix_cancel_alt2"
      ],
      "lines": [
        "算了算了！",
        "不选了！",
        "换一个！"
      ],
      "foley": "xq_foley_cancel"
    },
    "opponent_move": {
      "name": "对方落子",
      "clips": [
        "xq_mix_opponent",
        "xq_mix_opponent_alt",
        "xq_mix_opponent_alt2"
      ],
      "lines": [
        "走！",
        "对方走了！",
        "轮到你啦！"
      ],
      "foley": "xq_foley_opponent_move"
    },
    "check": {
      "name": "将军",
      "clips": [
        "xq_mix_check",
        "xq_mix_check_short",
        "xq_mix_check_taunt"
      ],
      "lines": [
        "将军啦！",
        "将！",
        "往哪逃啊？"
      ],
      "foley": "xq_foley_check"
    },
    "double_check": {
      "name": "双将",
      "clips": [
        "xq_mix_double_check",
        "xq_mix_double_check_alt"
      ],
      "lines": [
        "双将！",
        "两边将！"
      ],
      "foley": "xq_foley_double_check"
    },
    "respond_check": {
      "name": "应将",
      "clips": [
        "xq_mix_respond_check",
        "xq_mix_respond_check_alt",
        "xq_mix_respond_check_alt2"
      ],
      "lines": [
        "解掉！",
        "挡上！",
        "化险！"
      ],
      "foley": "xq_foley_respond_check"
    },
    "checkmate": {
      "name": "将死/绝杀",
      "clips": [
        "xq_mix_mate",
        "xq_mix_mate_alt",
        "xq_mix_mate_alt2"
      ],
      "lines": [
        "绝杀！",
        "没了没了！",
        "将死啦！"
      ],
      "foley": "xq_foley_mate"
    },
    "undo": {
      "name": "悔棋",
      "clips": [
        "xq_mix_undo",
        "xq_mix_undo_alt",
        "xq_mix_undo_slip"
      ],
      "lines": [
        "我重来啊！",
        "刚才那步当我没走！",
        "对不起对不起，手滑了！"
      ],
      "foley": "xq_foley_undo"
    },
    "game_start": {
      "name": "开局",
      "clips": [
        "xq_mix_start",
        "xq_mix_start_alt",
        "xq_mix_start_alt2"
      ],
      "lines": [
        "开棋喽！",
        "开局！",
        "上棋喽！"
      ],
      "foley": "xq_foley_start"
    },
    "restart": {
      "name": "重开",
      "clips": [
        "xq_mix_restart",
        "xq_mix_restart_alt",
        "xq_mix_restart_alt2"
      ],
      "lines": [
        "再来一盘！",
        "重来！",
        "再杀一盘！"
      ],
      "foley": "xq_foley_restart"
    },
    "win": {
      "name": "胜利",
      "clips": [
        "xq_mix_win",
        "xq_mix_win_alt",
        "xq_mix_win_alt2"
      ],
      "lines": [
        "赢啦！",
        "还有谁？",
        "拿下！"
      ],
      "foley": "xq_foley_win"
    },
    "lose": {
      "name": "失败",
      "clips": [
        "xq_mix_lose",
        "xq_mix_lose_alt",
        "xq_mix_lose_alt2"
      ],
      "lines": [
        "我怎么又输了！",
        "完了！",
        "栽了！"
      ],
      "foley": "xq_foley_lose"
    },
    "resign": {
      "name": "认输",
      "clips": [
        "xq_mix_resign",
        "xq_mix_resign_alt",
        "xq_mix_resign_alt2"
      ],
      "lines": [
        "认栽！",
        "我不下了……",
        "我认了！"
      ],
      "foley": "xq_foley_resign"
    },
    "draw": {
      "name": "和棋",
      "clips": [
        "xq_mix_draw",
        "xq_mix_draw_alt",
        "xq_mix_draw_alt2"
      ],
      "lines": [
        "和了！",
        "握手言和！",
        "平了！"
      ],
      "foley": "xq_foley_draw"
    },
    "draw_offer": {
      "name": "求和",
      "clips": [
        "xq_mix_draw_offer",
        "xq_mix_draw_offer_alt",
        "xq_mix_draw_offer_alt2"
      ],
      "lines": [
        "和了呗？",
        "求和啊？",
        "和一手？"
      ],
      "foley": "xq_foley_draw_offer"
    },
    "illegal": {
      "name": "非法走子",
      "clips": [
        "xq_mix_illegal",
        "xq_mix_illegal_alt",
        "xq_mix_illegal_alt2"
      ],
      "lines": [
        "这步不行！",
        "走不得！",
        "犯规啦！"
      ],
      "foley": "xq_foley_illegal"
    },
    "blocked": {
      "name": "别马腿/塞象眼",
      "clips": [
        "xq_mix_blocked",
        "xq_mix_blocked_alt",
        "xq_mix_blocked_alt2"
      ],
      "lines": [
        "卡住了！",
        "蹩住了！",
        "过不去！"
      ],
      "foley": "xq_foley_blocked"
    },
    "timeout": {
      "name": "超时",
      "clips": [
        "xq_mix_timeout",
        "xq_mix_timeout_alt",
        "xq_mix_timeout_alt2"
      ],
      "lines": [
        "时间到！",
        "超时啦！",
        "没时间了！"
      ],
      "foley": "xq_foley_timeout"
    },
    "stalemate": {
      "name": "困毙",
      "clips": [
        "xq_mix_stalemate",
        "xq_mix_stalemate_alt",
        "xq_mix_stalemate_alt2"
      ],
      "lines": [
        "闷宫了！",
        "困死了！",
        "无子可动！"
      ],
      "foley": "xq_foley_stalemate"
    },
    "perpetual_check": {
      "name": "长将违规",
      "clips": [
        "xq_mix_perpetual",
        "xq_mix_perpetual_alt",
        "xq_mix_perpetual_alt2"
      ],
      "lines": [
        "长将不行！",
        "不许长将！",
        "长将犯规！"
      ],
      "foley": "xq_foley_perpetual"
    }
  },
  "chess": {
    "move_king": {
      "name": "国王走子",
      "clips": [
        "ch_mix_king",
        "ch_mix_king_alt",
        "ch_mix_king_alt2"
      ],
      "lines": [
        "王走！",
        "国王动！",
        "御驾挪！"
      ],
      "foley": "ch_foley_king"
    },
    "move_queen": {
      "name": "后走子",
      "clips": [
        "ch_mix_queen",
        "ch_mix_queen_alt",
        "ch_mix_queen_alt2"
      ],
      "lines": [
        "后出击！",
        "后走！",
        "女王出击！"
      ],
      "foley": "ch_foley_queen"
    },
    "move_rook": {
      "name": "车走子",
      "clips": [
        "ch_mix_rook",
        "ch_mix_rook_alt",
        "ch_mix_rook_alt2"
      ],
      "lines": [
        "车冲！",
        "车走！",
        "直线冲！"
      ],
      "foley": "ch_foley_rook"
    },
    "move_bishop": {
      "name": "象走子",
      "clips": [
        "ch_mix_bishop",
        "ch_mix_bishop_alt",
        "ch_mix_bishop_alt2"
      ],
      "lines": [
        "象斜飞！",
        "斜走！",
        "主教飞！"
      ],
      "foley": "ch_foley_bishop"
    },
    "move_knight": {
      "name": "马走子",
      "clips": [
        "ch_mix_knight",
        "ch_mix_knight_alt",
        "ch_mix_knight_alt2"
      ],
      "lines": [
        "马跳！",
        "骑士跳！",
        "拐弯跳！"
      ],
      "foley": "ch_foley_knight"
    },
    "move_pawn": {
      "name": "兵走子",
      "clips": [
        "ch_mix_pawn",
        "ch_mix_pawn_alt",
        "ch_mix_pawn_alt2"
      ],
      "lines": [
        "兵进！",
        "小兵上！",
        "兵拱！"
      ],
      "foley": "ch_foley_pawn"
    },
    "capture": {
      "name": "吃子",
      "clips": [
        "ch_mix_capture",
        "ch_mix_capture_alt",
        "ch_mix_capture_alt2"
      ],
      "lines": [
        "吃掉！",
        "收下！",
        "拿下！"
      ],
      "foley": "ch_foley_capture"
    },
    "castle_kingside": {
      "name": "短易位/王车易位",
      "clips": [
        "ch_mix_castle_short",
        "ch_mix_castle_short_alt",
        "ch_mix_castle_short_alt2"
      ],
      "lines": [
        "王车易位！",
        "短易位！",
        "王车一换！"
      ],
      "foley": "ch_foley_castle_short"
    },
    "castle_queenside": {
      "name": "长易位",
      "clips": [
        "ch_mix_castle_long",
        "ch_mix_castle_long_alt2"
      ],
      "lines": [
        "长易位！",
        "长换位！"
      ],
      "foley": "ch_foley_castle_long"
    },
    "en_passant": {
      "name": "吃过路兵",
      "clips": [
        "ch_mix_en_passant",
        "ch_mix_en_passant_alt",
        "ch_mix_en_passant_alt2"
      ],
      "lines": [
        "吃过路兵！",
        "过路吃！",
        "斜切掉！"
      ],
      "foley": "ch_foley_en_passant"
    },
    "promote_queen": {
      "name": "兵升后",
      "clips": [
        "ch_mix_promote_queen",
        "ch_mix_promote_queen_alt",
        "ch_mix_promote_queen_alt2"
      ],
      "lines": [
        "兵升后！",
        "变皇后！",
        "升成后！"
      ],
      "foley": "ch_foley_promote"
    },
    "promote_other": {
      "name": "兵升变（车/马/象）",
      "clips": [
        "ch_mix_promote",
        "ch_mix_promote_alt",
        "ch_mix_promote_alt2"
      ],
      "lines": [
        "升变！",
        "变身！",
        "升级啦！"
      ],
      "foley": "ch_foley_promote"
    },
    "check": {
      "name": "将军",
      "clips": [
        "ch_mix_check",
        "ch_mix_check_alt",
        "ch_mix_check_alt2"
      ],
      "lines": [
        "将军！",
        "将！",
        "将军啦！"
      ],
      "foley": "ch_foley_check"
    },
    "checkmate": {
      "name": "将死",
      "clips": [
        "ch_mix_mate",
        "ch_mix_mate_alt",
        "ch_mix_mate_alt2"
      ],
      "lines": [
        "将死！",
        "将死啦！",
        "绝杀！"
      ],
      "foley": "ch_foley_mate"
    },
    "stalemate": {
      "name": "逼和",
      "clips": [
        "ch_mix_stalemate",
        "ch_mix_stalemate_alt2"
      ],
      "lines": [
        "逼和！",
        "无子可动！"
      ],
      "foley": "ch_foley_stalemate"
    },
    "place": {
      "name": "落子（泛用）",
      "clips": [
        "ch_mix_place",
        "ch_mix_place_alt"
      ],
      "lines": [
        "走！",
        "落子！"
      ],
      "foley": "ch_foley_place"
    },
    "select": {
      "name": "选子",
      "clips": [
        "ch_mix_select",
        "ch_mix_select_alt",
        "ch_mix_select_alt2"
      ],
      "lines": [
        "就它！",
        "选中！",
        "盯它！"
      ],
      "foley": "ch_foley_select"
    },
    "cancel_select": {
      "name": "取消选子",
      "clips": [
        "ch_mix_cancel",
        "ch_mix_cancel_alt",
        "ch_mix_cancel_alt2"
      ],
      "lines": [
        "算了！",
        "取消！",
        "不选了！"
      ],
      "foley": "ch_foley_cancel"
    },
    "undo": {
      "name": "悔棋",
      "clips": [
        "ch_mix_undo",
        "ch_mix_undo_alt",
        "ch_mix_undo_alt2"
      ],
      "lines": [
        "我重来啊！",
        "撤回！",
        "手滑重来！"
      ],
      "foley": "ch_foley_undo"
    },
    "game_start": {
      "name": "开局",
      "clips": [
        "ch_mix_start",
        "ch_mix_start_alt",
        "ch_mix_start_alt2"
      ],
      "lines": [
        "开棋喽！",
        "开局！",
        "开战喽！"
      ],
      "foley": "ch_foley_start"
    },
    "win": {
      "name": "胜利",
      "clips": [
        "ch_mix_win",
        "ch_mix_win_alt",
        "ch_mix_win_alt2"
      ],
      "lines": [
        "赢啦！",
        "胜利！",
        "拿下！"
      ],
      "foley": "ch_foley_win"
    },
    "resign": {
      "name": "认输",
      "clips": [
        "ch_mix_resign",
        "ch_mix_resign_alt",
        "ch_mix_resign_alt2"
      ],
      "lines": [
        "认栽！",
        "投降！",
        "我不下了！"
      ],
      "foley": "ch_foley_resign"
    },
    "illegal": {
      "name": "非法走子",
      "clips": [
        "ch_mix_illegal",
        "ch_mix_illegal_alt",
        "ch_mix_illegal_alt2"
      ],
      "lines": [
        "这步不行！",
        "走不得！",
        "不行啊！"
      ],
      "foley": "ch_foley_illegal"
    },
    "timeout": {
      "name": "超时",
      "clips": [
        "ch_mix_timeout",
        "ch_mix_timeout_alt",
        "ch_mix_timeout_alt2"
      ],
      "lines": [
        "时间到！",
        "超时啦！",
        "钟停了！"
      ],
      "foley": "ch_foley_timeout"
    },
    "draw": {
      "name": "和棋",
      "clips": [
        "ch_mix_draw",
        "ch_mix_draw_alt",
        "ch_mix_draw_alt2"
      ],
      "lines": [
        "和了！",
        "平局！",
        "握手！"
      ],
      "foley": "ch_foley_draw"
    },
    "lose": {
      "name": "失败",
      "clips": [
        "xq_mix_lose",
        "xq_mix_lose_alt",
        "xq_mix_lose_alt2"
      ],
      "lines": [
        "我怎么又输了！",
        "完了！",
        "栽了！"
      ],
      "foley": "xq_foley_lose"
    },
    "draw_offer": {
      "name": "求和",
      "clips": [
        "xq_mix_draw_offer",
        "xq_mix_draw_offer_alt",
        "xq_mix_draw_offer_alt2"
      ],
      "lines": [
        "和了呗？",
        "求和啊？",
        "和一手？"
      ],
      "foley": "xq_foley_draw_offer"
    },
    "restart": {
      "name": "重开",
      "clips": [
        "xq_mix_restart",
        "xq_mix_restart_alt",
        "xq_mix_restart_alt2"
      ],
      "lines": [
        "再来一盘！",
        "重来！",
        "再杀一盘！"
      ],
      "foley": "xq_foley_restart"
    },
    "opponent_move": {
      "name": "对方落子",
      "clips": [
        "xq_mix_opponent",
        "xq_mix_opponent_alt",
        "xq_mix_opponent_alt2"
      ],
      "lines": [
        "走！",
        "对方走了！",
        "轮到你啦！"
      ],
      "foley": "xq_foley_opponent_move"
    }
  }
} as const;
