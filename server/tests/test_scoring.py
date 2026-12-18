from app.scoring import (
    MAX_OVERS_PER_INNINGS,
    apply_ball,
    can_bowler_bowl,
    get_eligible_bowlers,
)
import pytest


def create_test_innings(overrides=None):
    innings = {
        "inningsNumber": 1,
        "battingTeamId": "team-a",
        "battingTeamName": "Team A",
        "battingTeamShort": "TMA",
        "bowlingTeamId": "team-b",
        "bowlingTeamName": "Team B",
        "bowlingTeamShort": "TMB",
        "runs": 0,
        "wickets": 0,
        "balls": 0,
        "maxOvers": MAX_OVERS_PER_INNINGS,
        "extras": {"wides": 0, "noBalls": 0, "byes": 0, "total": 0},
        "batters": [
            {
                "playerId": "bat-1",
                "name": "Batter 1",
                "runs": 0,
                "balls": 0,
                "fours": 0,
                "sixes": 0,
                "isOut": False,
            },
            {
                "playerId": "bat-2",
                "name": "Batter 2",
                "runs": 0,
                "balls": 0,
                "fours": 0,
                "sixes": 0,
                "isOut": False,
            },
        ],
        "strikerId": "bat-1",
        "nonStrikerId": "bat-2",
        "bowlers": [
            {
                "playerId": "bowl-1",
                "name": "Bowler 1",
                "balls": 0,
                "maidens": 0,
                "runsConceded": 0,
                "wickets": 0,
                "wides": 0,
                "noBalls": 0,
            }
        ],
        "currentBowlerId": "bowl-1",
        "nextBatterIndex": 2,
        "battingOrder": [
            {"playerId": f"bat-{i}", "name": f"Batter {i}"} for i in range(1, 12)
        ],
        "bowlingOrder": [
            {"playerId": f"bowl-{i}", "name": f"Bowler {i}"} for i in range(1, 6)
        ],
        "recentBalls": [],
        "isComplete": False,
    }
    if overrides:
        innings.update(overrides)
    return innings


def test_strike_rotation_odd_and_even_runs():
    inn = create_test_innings()

    inn = apply_ball(inn, {"runsOffBat": 1})
    assert inn["runs"] == 1
    assert inn["balls"] == 1
    assert inn["strikerId"] == "bat-2"
    assert inn["nonStrikerId"] == "bat-1"

    inn = apply_ball(inn, {"runsOffBat": 2})
    assert inn["runs"] == 3
    assert inn["strikerId"] == "bat-2"

    inn = apply_ball(inn, {"runsOffBat": 3})
    assert inn["runs"] == 6
    assert inn["strikerId"] == "bat-1"


def test_strike_rotation_at_over_end():
    inn = create_test_innings()
    for _ in range(5):
        inn = apply_ball(inn, {"runsOffBat": 0})
    assert inn["balls"] == 5
    assert inn["strikerId"] == "bat-1"

    inn = apply_ball(inn, {"runsOffBat": 0})
    assert inn["balls"] == 6
    assert inn["strikerId"] == "bat-2"
    assert inn["nonStrikerId"] == "bat-1"

    inn2 = create_test_innings()
    for _ in range(5):
        inn2 = apply_ball(inn2, {"runsOffBat": 0})
    inn2 = apply_ball(inn2, {"runsOffBat": 1})
    assert inn2["balls"] == 6
    assert inn2["strikerId"] == "bat-1"


def test_wide_and_noball_rules():
    inn = create_test_innings()

    inn = apply_ball(inn, {"extraType": "wide"})
    assert inn["runs"] == 1
    assert inn["balls"] == 0
    assert inn["extras"]["wides"] == 1
    assert inn["extras"]["total"] == 1
    assert inn["batters"][0]["balls"] == 0
    assert inn["bowlers"][0]["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 1
    assert inn["strikerId"] == "bat-2"

    inn = apply_ball(inn, {"extraType": "noball", "runsOffBat": 4})
    assert inn["runs"] == 6
    assert inn["balls"] == 0
    assert inn["extras"]["noBalls"] == 1
    assert inn["extras"]["total"] == 2
    assert inn["batters"][1]["runs"] == 4
    assert inn["batters"][1]["fours"] == 1
    assert inn["batters"][1]["balls"] == 1
    assert inn["bowlers"][0]["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 6


def test_wide_with_additional_runs_and_chase():
    # Basic wide = 1 extra, rotates strike
    inn = apply_ball(create_test_innings(), {"extraType": "wide", "additionalRuns": 0})
    assert inn["runs"] == 1
    assert inn["extras"]["wides"] == 1
    assert inn["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 1
    assert inn["strikerId"] == "bat-2"

    # Wide + 1 = 2 extras, strike stays
    inn = apply_ball(create_test_innings(), {"extraType": "wide", "additionalRuns": 1})
    assert inn["runs"] == 2
    assert inn["extras"]["wides"] == 2
    assert inn["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 2
    assert inn["strikerId"] == "bat-1"

    # Wide + 2 = 3 extras, strike rotates
    inn = apply_ball(create_test_innings(), {"extraType": "wide", "additionalRuns": 2})
    assert inn["runs"] == 3
    assert inn["extras"]["wides"] == 3
    assert inn["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 3
    assert inn["strikerId"] == "bat-2"

    # Wide + 3 = 4 extras, strike stays
    inn = apply_ball(create_test_innings(), {"extraType": "wide", "additionalRuns": 3})
    assert inn["runs"] == 4
    assert inn["extras"]["wides"] == 4
    assert inn["balls"] == 0
    assert inn["bowlers"][0]["runsConceded"] == 4
    assert inn["strikerId"] == "bat-1"

    # Chase ends on wide + additional runs
    chase = create_test_innings({"inningsNumber": 2, "target": 50, "runs": 47})
    chase = apply_ball(chase, {"extraType": "wide", "additionalRuns": 2})
    assert chase["runs"] == 50
    assert chase["balls"] == 0
    assert chase["isComplete"] is True


def test_bye_1_to_4_and_legbye_1_to_4():
    for runs in (1, 2, 3, 4):
        inn = apply_ball(
            create_test_innings(),
            {"deliveryType": "bye", "completedRuns": runs},
        )
        assert inn["runs"] == runs
        assert inn["balls"] == 1
        assert inn["extras"]["byes"] == runs
        assert inn["extras"]["total"] == runs
        assert inn["batters"][0]["runs"] == 0
        assert inn["bowlers"][0]["runsConceded"] == 0
        assert inn["strikerId"] == ("bat-2" if runs % 2 == 1 else "bat-1")
        evt = inn["recentBalls"][0]
        assert evt["deliveryType"] == "bye"
        assert evt["byeRuns"] == runs
        assert evt["legalBall"] is True
        assert "legByeRuns" not in evt

    for runs in (1, 2, 3, 4):
        inn = apply_ball(
            create_test_innings(),
            {"deliveryType": "legbye", "completedRuns": runs},
        )
        assert inn["runs"] == runs
        assert inn["balls"] == 1
        assert inn["extras"]["legByes"] == runs
        assert inn["extras"]["total"] == runs
        assert inn["batters"][0]["runs"] == 0
        assert inn["bowlers"][0]["runsConceded"] == 0
        assert inn["strikerId"] == ("bat-2" if runs % 2 == 1 else "bat-1")
        evt = inn["recentBalls"][0]
        assert evt["deliveryType"] == "legbye"
        assert evt["legByeRuns"] == runs
        assert evt["legalBall"] is True
        assert "byeRuns" not in evt


def test_overthrows_across_all_delivery_types():
    # 1. Normal + Overthrow
    norm = apply_ball(
        create_test_innings(),
        {"deliveryType": "normal", "batterRuns": 1, "overthrowRuns": 2},
    )
    assert norm["runs"] == 3
    assert norm["balls"] == 1
    assert norm["extras"]["total"] == 0
    assert norm["batters"][0]["runs"] == 3
    assert norm["bowlers"][0]["runsConceded"] == 3
    assert norm["strikerId"] == "bat-2"

    # 2. Bye + Overthrow
    bye_ot = apply_ball(
        create_test_innings(),
        {"deliveryType": "bye", "completedRuns": 1, "overthrowRuns": 2},
    )
    assert bye_ot["runs"] == 3
    assert bye_ot["extras"]["byes"] == 3
    assert bye_ot["batters"][0]["runs"] == 0
    assert bye_ot["bowlers"][0]["runsConceded"] == 0
    assert bye_ot["strikerId"] == "bat-2"

    # 3. Leg Bye + Overthrow
    lb_ot = apply_ball(
        create_test_innings(),
        {"deliveryType": "legbye", "completedRuns": 2, "overthrowRuns": 2},
    )
    assert lb_ot["runs"] == 4
    assert lb_ot["extras"]["legByes"] == 4
    assert lb_ot["batters"][0]["runs"] == 0
    assert lb_ot["bowlers"][0]["runsConceded"] == 0
    assert lb_ot["strikerId"] == "bat-1"

    # 4. Wide + Overthrow
    wd_ot = apply_ball(
        create_test_innings(),
        {"deliveryType": "wide", "additionalRuns": 1, "overthrowRuns": 2},
    )
    assert wd_ot["runs"] == 4
    assert wd_ot["balls"] == 0
    assert wd_ot["extras"]["wides"] == 4
    assert wd_ot["bowlers"][0]["runsConceded"] == 4
    assert wd_ot["strikerId"] == "bat-1"

    # 5. No Ball + Overthrow (hit by bat)
    nb_hit = apply_ball(
        create_test_innings(),
        {"deliveryType": "noball", "batterRuns": 1, "overthrowRuns": 2},
    )
    assert nb_hit["runs"] == 4
    assert nb_hit["balls"] == 0
    assert nb_hit["extras"]["noBalls"] == 1
    assert nb_hit["batters"][0]["runs"] == 3
    assert nb_hit["bowlers"][0]["runsConceded"] == 4
    assert nb_hit["strikerId"] == "bat-2"

    # No Ball + Overthrow (not hit by bat -> byes)
    nb_miss = apply_ball(
        create_test_innings(),
        {"deliveryType": "noball", "batterRuns": 0, "overthrowRuns": 2},
    )
    assert nb_miss["runs"] == 3
    assert nb_miss["extras"]["noBalls"] == 1
    assert nb_miss["extras"]["byes"] == 2
    assert nb_miss["batters"][0]["runs"] == 0
    assert nb_miss["bowlers"][0]["runsConceded"] == 1


def test_still_rejects_lbw():
    inn = create_test_innings()
    with pytest.raises(ValueError, match="LBW"):
        apply_ball(inn, {"isWicket": True, "wicketType": "lbw"})


def test_wicket_and_new_batter():
    inn = create_test_innings()
    inn = apply_ball(
        inn,
        {"isWicket": True, "wicketType": "bowled", "nextBatterId": "bat-5"},
    )
    assert inn["wickets"] == 1
    assert inn["balls"] == 1
    assert inn["strikerId"] == "bat-5"
    assert inn["bowlers"][0]["wickets"] == 1

    inn = apply_ball(
        inn,
        {
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-2",
            "nextBatterId": "bat-3",
        },
    )
    assert inn["wickets"] == 2
    assert inn["nonStrikerId"] == "bat-3"
    assert inn["bowlers"][0]["wickets"] == 1


def test_innings_ends_at_10_overs():
    inn = create_test_innings()
    for _ in range(60):
        inn = apply_ball(inn, {"runsOffBat": 1})
    assert inn["balls"] == 60
    assert inn["isComplete"] is True


def test_innings_ends_at_10_wickets():
    inn = create_test_innings()
    for _ in range(10):
        inn = apply_ball(inn, {"isWicket": True, "wicketType": "caught"})
    assert inn["wickets"] == 10
    assert inn["isComplete"] is True


def test_chase_ends_when_target_passed():
    inn = create_test_innings({"inningsNumber": 2, "target": 10, "runs": 6})
    inn = apply_ball(inn, {"runsOffBat": 4})
    assert inn["runs"] == 10
    assert inn["isComplete"] is True


def test_max_2_overs_per_bowler_and_no_consecutive_overs():
    inn = create_test_innings(
        {
            "bowlers": [
                {
                    "playerId": "bowl-1",
                    "name": "Bowler 1",
                    "balls": 12,
                    "maidens": 0,
                    "runsConceded": 15,
                    "wickets": 1,
                    "wides": 0,
                    "noBalls": 0,
                },
                {
                    "playerId": "bowl-2",
                    "name": "Bowler 2",
                    "balls": 6,
                    "maidens": 0,
                    "runsConceded": 8,
                    "wickets": 0,
                    "wides": 0,
                    "noBalls": 0,
                },
                {
                    "playerId": "bowl-3",
                    "name": "Bowler 3",
                    "balls": 6,
                    "maidens": 0,
                    "runsConceded": 5,
                    "wickets": 1,
                    "wides": 0,
                    "noBalls": 0,
                },
            ]
        }
    )

    assert can_bowler_bowl(inn, "bowl-1") is False
    assert can_bowler_bowl(inn, "bowl-2", "bowl-2") is False
    assert can_bowler_bowl(inn, "bowl-3", "bowl-2") is True

    options = get_eligible_bowlers(inn, "bowl-2")
    by_id = {o["playerId"]: o for o in options}
    assert by_id["bowl-1"]["eligible"] is False
    assert by_id["bowl-2"]["eligible"] is False
    assert by_id["bowl-3"]["eligible"] is True


def test_runout_completed_runs_crossing_overthrows_and_extras():
    # Striker out, 0 runs, crossed -> surviving non-striker takes strike
    ro_crossed = apply_ball(
        create_test_innings(),
        {
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-1",
            "completedRuns": 0,
            "crossedAtWicket": True,
            "nextBatterId": "bat-3",
        },
    )
    assert ro_crossed["strikerId"] == "bat-2"
    assert ro_crossed["nonStrikerId"] == "bat-3"
    assert ro_crossed["runs"] == 0

    # Non-striker out on 1 completed + 2 overthrow runs -> 3 runs credited to bat-1
    ro_ot = apply_ball(
        create_test_innings(),
        {
            "deliveryType": "normal",
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-2",
            "completedRuns": 1,
            "overthrowRuns": 2,
            "crossedAtWicket": False,
            "nextBatterId": "bat-3",
        },
    )
    assert ro_ot["runs"] == 3
    assert next(b for b in ro_ot["batters"] if b["playerId"] == "bat-1")["runs"] == 3
    assert next(b for b in ro_ot["batters"] if b["playerId"] == "bat-2")["isOut"] is True
    assert ro_ot["strikerId"] == "bat-3"
    assert ro_ot["nonStrikerId"] == "bat-1"
    assert ro_ot["bowlers"][0]["wickets"] == 0

    # Wide + Run Out (striker out, 0 additional runs, didn't cross)
    ro_wide = apply_ball(
        create_test_innings(),
        {
            "deliveryType": "wide",
            "additionalRuns": 0,
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-1",
            "crossedAtWicket": False,
            "nextBatterId": "bat-3",
        },
    )
    assert ro_wide["runs"] == 1
    assert ro_wide["extras"]["wides"] == 1
    assert ro_wide["balls"] == 0
    assert ro_wide["strikerId"] == "bat-3"
    assert ro_wide["nonStrikerId"] == "bat-2"
    assert ro_wide["recentBalls"][-1]["chipLabel"] == "1+W"

    # End-of-over Run Out applies end-of-over swap after placement
    ro_over_end = apply_ball(
        create_test_innings({"balls": 5}),
        {
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-1",
            "completedRuns": 0,
            "crossedAtWicket": False,
            "nextBatterId": "bat-3",
        },
    )
    assert ro_over_end["balls"] == 6
    assert ro_over_end["strikerId"] == "bat-2"
    assert ro_over_end["nonStrikerId"] == "bat-3"

    # Reject invalid dismissedBatterId
    with pytest.raises(ValueError):
        apply_ball(
            create_test_innings(),
            {
                "isWicket": True,
                "wicketType": "runout",
                "dismissedBatterId": "bat-99",
            },
        )


def test_fielder_name_in_caught_and_runout_dismissal_and_commentary():
    caught_inn = apply_ball(
        create_test_innings(),
        {
            "isWicket": True,
            "wicketType": "caught",
            "fielderId": "bowl-2",
            "fielderName": "Fielder Two",
        },
    )
    assert caught_inn["batters"][0]["dismissal"] == "c Fielder Two b Bowler 1"
    assert "Caught by Fielder Two off Bowler 1" in caught_inn["recentBalls"][-1]["commentary"]
    assert caught_inn["recentBalls"][-1]["fielderName"] == "Fielder Two"

    candb_inn = apply_ball(
        create_test_innings(),
        {
            "isWicket": True,
            "wicketType": "caught",
            "fielderId": "bowl-1",
            "fielderName": "Bowler 1",
        },
    )
    assert candb_inn["batters"][0]["dismissal"] == "c & b Bowler 1"
    assert "Caught & bowled by Bowler 1" in candb_inn["recentBalls"][-1]["commentary"]

    ro_inn = apply_ball(
        create_test_innings(),
        {
            "isWicket": True,
            "wicketType": "runout",
            "dismissedBatterId": "bat-2",
            "completedRuns": 1,
            "fielderId": "bowl-3",
            "fielderName": "Charan",
        },
    )
    assert ro_inn["batters"][1]["dismissal"] == "run out (Charan)"
    assert "run out by Charan (1 run)" in ro_inn["recentBalls"][-1]["commentary"]
    assert ro_inn["recentBalls"][-1]["fielderName"] == "Charan"

