package com.qilian.tv.game

import com.qilian.tv.R

// 由 tools/sfx/build_bank.py 生成，请勿手改。

/** 一个音效事件：随机挑一条混合音效；关闭语音时播 foley。 */
class SfxEvent(val clips: IntArray, val foley: Int)

object SfxBank {
    val xiangqi: Map<String, SfxEvent> = mapOf(
        "move_king" to SfxEvent(intArrayOf(R.raw.xq_mix_king, R.raw.xq_mix_king_alt, R.raw.xq_mix_king_alt2), R.raw.xq_foley_king), // 将/帅走子
        "move_advisor" to SfxEvent(intArrayOf(R.raw.xq_mix_advisor, R.raw.xq_mix_advisor_alt, R.raw.xq_mix_advisor_alt2), R.raw.xq_foley_advisor), // 士/仕走子
        "move_elephant" to SfxEvent(intArrayOf(R.raw.xq_mix_elephant, R.raw.xq_mix_elephant_alt, R.raw.xq_mix_elephant_alt2), R.raw.xq_foley_elephant), // 象/相飞象
        "move_horse" to SfxEvent(intArrayOf(R.raw.xq_mix_horse, R.raw.xq_mix_horse_alt, R.raw.xq_mix_horse_alt2), R.raw.xq_foley_horse), // 马跳马
        "move_rook" to SfxEvent(intArrayOf(R.raw.xq_mix_rook, R.raw.xq_mix_rook_alt, R.raw.xq_mix_rook_alt2), R.raw.xq_foley_rook), // 车走子
        "move_cannon_fire" to SfxEvent(intArrayOf(R.raw.xq_mix_cannon, R.raw.xq_mix_cannon_alt, R.raw.xq_mix_cannon_alt2), R.raw.xq_foley_cannon), // 炮打炮/开炮
        "move_cannon_setup" to SfxEvent(intArrayOf(R.raw.xq_mix_cannon_setup, R.raw.xq_mix_cannon_setup_alt, R.raw.xq_mix_cannon_setup_alt2), R.raw.xq_foley_cannon_setup), // 架炮
        "move_pawn" to SfxEvent(intArrayOf(R.raw.xq_mix_pawn, R.raw.xq_mix_pawn_roll, R.raw.xq_mix_pawn_alt2), R.raw.xq_foley_pawn_roll), // 兵/卒拱卒
        "pawn_cross_river" to SfxEvent(intArrayOf(R.raw.xq_mix_pawn_river, R.raw.xq_mix_pawn_river_alt, R.raw.xq_mix_pawn_river_alt2), R.raw.xq_foley_pawn_river), // 卒过河
        "capture" to SfxEvent(intArrayOf(R.raw.xq_mix_capture, R.raw.xq_mix_capture_smug, R.raw.xq_mix_capture_chomp), R.raw.xq_foley_capture), // 吃子（通用）
        "capture_rook" to SfxEvent(intArrayOf(R.raw.xq_mix_capture_rook, R.raw.xq_mix_capture_rook_alt, R.raw.xq_mix_capture_rook_alt2), R.raw.xq_foley_capture), // 车吃子
        "capture_cannon" to SfxEvent(intArrayOf(R.raw.xq_mix_capture_cannon, R.raw.xq_mix_capture_cannon_alt, R.raw.xq_mix_capture_cannon_alt2), R.raw.xq_foley_cannon), // 炮吃子
        "capture_horse" to SfxEvent(intArrayOf(R.raw.xq_mix_capture_horse, R.raw.xq_mix_capture_horse_alt, R.raw.xq_mix_capture_horse_alt2), R.raw.xq_foley_capture), // 马吃子
        "capture_pawn" to SfxEvent(intArrayOf(R.raw.xq_mix_capture_pawn, R.raw.xq_mix_capture_pawn_alt, R.raw.xq_mix_capture_pawn_alt2), R.raw.xq_foley_capture), // 兵卒吃子
        "exchange" to SfxEvent(intArrayOf(R.raw.xq_mix_exchange, R.raw.xq_mix_exchange_alt, R.raw.xq_mix_exchange_alt2), R.raw.xq_foley_capture), // 兑子
        "place" to SfxEvent(intArrayOf(R.raw.xq_mix_place, R.raw.xq_mix_place_alt, R.raw.xq_mix_place_alt2), R.raw.xq_foley_place), // 落子/出棋（泛用）
        "select" to SfxEvent(intArrayOf(R.raw.xq_mix_select, R.raw.xq_mix_select_alt, R.raw.xq_mix_select_alt2), R.raw.xq_foley_select), // 选子
        "cancel_select" to SfxEvent(intArrayOf(R.raw.xq_mix_cancel, R.raw.xq_mix_cancel_alt, R.raw.xq_mix_cancel_alt2), R.raw.xq_foley_cancel), // 取消选子
        "opponent_move" to SfxEvent(intArrayOf(R.raw.xq_mix_opponent, R.raw.xq_mix_opponent_alt, R.raw.xq_mix_opponent_alt2), R.raw.xq_foley_opponent_move), // 对方落子
        "check" to SfxEvent(intArrayOf(R.raw.xq_mix_check, R.raw.xq_mix_check_short, R.raw.xq_mix_check_taunt), R.raw.xq_foley_check), // 将军
        "double_check" to SfxEvent(intArrayOf(R.raw.xq_mix_double_check, R.raw.xq_mix_double_check_alt), R.raw.xq_foley_double_check), // 双将
        "respond_check" to SfxEvent(intArrayOf(R.raw.xq_mix_respond_check, R.raw.xq_mix_respond_check_alt, R.raw.xq_mix_respond_check_alt2), R.raw.xq_foley_respond_check), // 应将
        "checkmate" to SfxEvent(intArrayOf(R.raw.xq_mix_mate, R.raw.xq_mix_mate_alt, R.raw.xq_mix_mate_alt2), R.raw.xq_foley_mate), // 将死/绝杀
        "undo" to SfxEvent(intArrayOf(R.raw.xq_mix_undo, R.raw.xq_mix_undo_alt, R.raw.xq_mix_undo_slip), R.raw.xq_foley_undo), // 悔棋
        "game_start" to SfxEvent(intArrayOf(R.raw.xq_mix_start, R.raw.xq_mix_start_alt, R.raw.xq_mix_start_alt2), R.raw.xq_foley_start), // 开局
        "restart" to SfxEvent(intArrayOf(R.raw.xq_mix_restart, R.raw.xq_mix_restart_alt, R.raw.xq_mix_restart_alt2), R.raw.xq_foley_restart), // 重开
        "win" to SfxEvent(intArrayOf(R.raw.xq_mix_win, R.raw.xq_mix_win_alt, R.raw.xq_mix_win_alt2), R.raw.xq_foley_win), // 胜利
        "lose" to SfxEvent(intArrayOf(R.raw.xq_mix_lose, R.raw.xq_mix_lose_alt, R.raw.xq_mix_lose_alt2), R.raw.xq_foley_lose), // 失败
        "resign" to SfxEvent(intArrayOf(R.raw.xq_mix_resign, R.raw.xq_mix_resign_alt, R.raw.xq_mix_resign_alt2), R.raw.xq_foley_resign), // 认输
        "draw" to SfxEvent(intArrayOf(R.raw.xq_mix_draw, R.raw.xq_mix_draw_alt, R.raw.xq_mix_draw_alt2), R.raw.xq_foley_draw), // 和棋
        "draw_offer" to SfxEvent(intArrayOf(R.raw.xq_mix_draw_offer, R.raw.xq_mix_draw_offer_alt, R.raw.xq_mix_draw_offer_alt2), R.raw.xq_foley_draw_offer), // 求和
        "illegal" to SfxEvent(intArrayOf(R.raw.xq_mix_illegal, R.raw.xq_mix_illegal_alt, R.raw.xq_mix_illegal_alt2), R.raw.xq_foley_illegal), // 非法走子
        "blocked" to SfxEvent(intArrayOf(R.raw.xq_mix_blocked, R.raw.xq_mix_blocked_alt, R.raw.xq_mix_blocked_alt2), R.raw.xq_foley_blocked), // 别马腿/塞象眼
        "timeout" to SfxEvent(intArrayOf(R.raw.xq_mix_timeout, R.raw.xq_mix_timeout_alt, R.raw.xq_mix_timeout_alt2), R.raw.xq_foley_timeout), // 超时
        "stalemate" to SfxEvent(intArrayOf(R.raw.xq_mix_stalemate, R.raw.xq_mix_stalemate_alt, R.raw.xq_mix_stalemate_alt2), R.raw.xq_foley_stalemate), // 困毙
        "perpetual_check" to SfxEvent(intArrayOf(R.raw.xq_mix_perpetual, R.raw.xq_mix_perpetual_alt, R.raw.xq_mix_perpetual_alt2), R.raw.xq_foley_perpetual), // 长将违规
    )
    val chess: Map<String, SfxEvent> = mapOf(
        "move_king" to SfxEvent(intArrayOf(R.raw.ch_mix_king, R.raw.ch_mix_king_alt, R.raw.ch_mix_king_alt2), R.raw.ch_foley_king), // 国王走子
        "move_queen" to SfxEvent(intArrayOf(R.raw.ch_mix_queen, R.raw.ch_mix_queen_alt, R.raw.ch_mix_queen_alt2), R.raw.ch_foley_queen), // 后走子
        "move_rook" to SfxEvent(intArrayOf(R.raw.ch_mix_rook, R.raw.ch_mix_rook_alt, R.raw.ch_mix_rook_alt2), R.raw.ch_foley_rook), // 车走子
        "move_bishop" to SfxEvent(intArrayOf(R.raw.ch_mix_bishop, R.raw.ch_mix_bishop_alt, R.raw.ch_mix_bishop_alt2), R.raw.ch_foley_bishop), // 象走子
        "move_knight" to SfxEvent(intArrayOf(R.raw.ch_mix_knight, R.raw.ch_mix_knight_alt, R.raw.ch_mix_knight_alt2), R.raw.ch_foley_knight), // 马走子
        "move_pawn" to SfxEvent(intArrayOf(R.raw.ch_mix_pawn, R.raw.ch_mix_pawn_alt, R.raw.ch_mix_pawn_alt2), R.raw.ch_foley_pawn), // 兵走子
        "capture" to SfxEvent(intArrayOf(R.raw.ch_mix_capture, R.raw.ch_mix_capture_alt, R.raw.ch_mix_capture_alt2), R.raw.ch_foley_capture), // 吃子
        "castle_kingside" to SfxEvent(intArrayOf(R.raw.ch_mix_castle_short, R.raw.ch_mix_castle_short_alt, R.raw.ch_mix_castle_short_alt2), R.raw.ch_foley_castle_short), // 短易位/王车易位
        "castle_queenside" to SfxEvent(intArrayOf(R.raw.ch_mix_castle_long, R.raw.ch_mix_castle_long_alt2), R.raw.ch_foley_castle_long), // 长易位
        "en_passant" to SfxEvent(intArrayOf(R.raw.ch_mix_en_passant, R.raw.ch_mix_en_passant_alt, R.raw.ch_mix_en_passant_alt2), R.raw.ch_foley_en_passant), // 吃过路兵
        "promote_queen" to SfxEvent(intArrayOf(R.raw.ch_mix_promote_queen, R.raw.ch_mix_promote_queen_alt, R.raw.ch_mix_promote_queen_alt2), R.raw.ch_foley_promote), // 兵升后
        "promote_other" to SfxEvent(intArrayOf(R.raw.ch_mix_promote, R.raw.ch_mix_promote_alt, R.raw.ch_mix_promote_alt2), R.raw.ch_foley_promote), // 兵升变（车/马/象）
        "check" to SfxEvent(intArrayOf(R.raw.ch_mix_check, R.raw.ch_mix_check_alt, R.raw.ch_mix_check_alt2), R.raw.ch_foley_check), // 将军
        "checkmate" to SfxEvent(intArrayOf(R.raw.ch_mix_mate, R.raw.ch_mix_mate_alt, R.raw.ch_mix_mate_alt2), R.raw.ch_foley_mate), // 将死
        "stalemate" to SfxEvent(intArrayOf(R.raw.ch_mix_stalemate, R.raw.ch_mix_stalemate_alt2), R.raw.ch_foley_stalemate), // 逼和
        "place" to SfxEvent(intArrayOf(R.raw.ch_mix_place, R.raw.ch_mix_place_alt), R.raw.ch_foley_place), // 落子（泛用）
        "select" to SfxEvent(intArrayOf(R.raw.ch_mix_select, R.raw.ch_mix_select_alt, R.raw.ch_mix_select_alt2), R.raw.ch_foley_select), // 选子
        "cancel_select" to SfxEvent(intArrayOf(R.raw.ch_mix_cancel, R.raw.ch_mix_cancel_alt, R.raw.ch_mix_cancel_alt2), R.raw.ch_foley_cancel), // 取消选子
        "undo" to SfxEvent(intArrayOf(R.raw.ch_mix_undo, R.raw.ch_mix_undo_alt, R.raw.ch_mix_undo_alt2), R.raw.ch_foley_undo), // 悔棋
        "game_start" to SfxEvent(intArrayOf(R.raw.ch_mix_start, R.raw.ch_mix_start_alt, R.raw.ch_mix_start_alt2), R.raw.ch_foley_start), // 开局
        "win" to SfxEvent(intArrayOf(R.raw.ch_mix_win, R.raw.ch_mix_win_alt, R.raw.ch_mix_win_alt2), R.raw.ch_foley_win), // 胜利
        "resign" to SfxEvent(intArrayOf(R.raw.ch_mix_resign, R.raw.ch_mix_resign_alt, R.raw.ch_mix_resign_alt2), R.raw.ch_foley_resign), // 认输
        "illegal" to SfxEvent(intArrayOf(R.raw.ch_mix_illegal, R.raw.ch_mix_illegal_alt, R.raw.ch_mix_illegal_alt2), R.raw.ch_foley_illegal), // 非法走子
        "timeout" to SfxEvent(intArrayOf(R.raw.ch_mix_timeout, R.raw.ch_mix_timeout_alt, R.raw.ch_mix_timeout_alt2), R.raw.ch_foley_timeout), // 超时
        "draw" to SfxEvent(intArrayOf(R.raw.ch_mix_draw, R.raw.ch_mix_draw_alt, R.raw.ch_mix_draw_alt2), R.raw.ch_foley_draw), // 和棋
        "lose" to SfxEvent(intArrayOf(R.raw.xq_mix_lose, R.raw.xq_mix_lose_alt, R.raw.xq_mix_lose_alt2), R.raw.xq_foley_lose), // 失败
        "draw_offer" to SfxEvent(intArrayOf(R.raw.xq_mix_draw_offer, R.raw.xq_mix_draw_offer_alt, R.raw.xq_mix_draw_offer_alt2), R.raw.xq_foley_draw_offer), // 求和
        "restart" to SfxEvent(intArrayOf(R.raw.xq_mix_restart, R.raw.xq_mix_restart_alt, R.raw.xq_mix_restart_alt2), R.raw.xq_foley_restart), // 重开
        "opponent_move" to SfxEvent(intArrayOf(R.raw.xq_mix_opponent, R.raw.xq_mix_opponent_alt, R.raw.xq_mix_opponent_alt2), R.raw.xq_foley_opponent_move), // 对方落子
    )
}
