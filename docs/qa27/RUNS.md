# Nhật ký kiểm tra cục bộ

Mã nội dung phần web, API và hợp đồng được kiểm tra trên đĩa khi lập bảng là `d55e36d4cad21acdcd7af5401dcc008461af756b7b996cd632208d79c8088939`. Mỗi liên kết lượt chạy mở nhật ký gốc. Giờ Việt Nam, tháng và ngày đứng trước giờ. Thời lượng từ khi bắt đầu ca đầu tới khi xong ca cuối, chưa gồm thời gian tạo dữ liệu và biên dịch. Không cộng ca trùng thành số lỗi.

Chỉ nhận kết quả của từng ca thành công khi mã của lượt trùng mã đích và không đổi trong lúc chạy. Dòng có cả ca trượt và đạt vẫn ghi từng ca riêng. Nhật ký ban đầu có thể thiếu dấu nhận diện hoặc thiếu thời điểm kết thúc. Không thay số liệu thiếu bằng 0.

| Lượt | Bắt đầu +07 | Giây | Mã | Cùng bản | Ca đạt | Ca trượt hoặc dở |
|---|---|---:|---|---|---|---|
| [initial-B14](../../output/QA27/initial-B14/run.json) | 01-01 18:15:50 | 60 | — | — | baseline | — |
| [R0-e41](../../output/QA27/R0-e41/run.json) | 01-01 18:17:19 | 16 | — | — | — | e41 |
| [R0-e36](../../output/QA27/R0-e36/run.json) | 01-01 18:18:06 | 15 | — | — | — | e36 |
| [R0-e29](../../output/QA27/R0-e29/run.json) | 01-01 18:19:09 | 3 | — | — | — | e29 |
| [R0-private1](../../output/QA27/R0-private1/run.json) | 01-01 18:20:06 | 17 | — | — | — | e29, e55 |
| [R0-private2](../../output/QA27/R0-private2/run.json) | 01-01 18:21:06 | 19 | — | — | — | e29, e55 |
| [R0-private3](../../output/QA27/R0-private3/run.json) | 01-01 18:22:06 | 15 | — | — | — | e29 |
| [R1-e41](../../output/QA27/R1-e41/run.json) | 01-01 18:23:52 | 12 | — | — | e41 | — |
| [R0-ledger](../../output/QA27/R0-ledger/run.json) | 01-01 18:25:50 | 0 | — | — | — | ledger |
| [R0-ledger2](../../output/QA27/R0-ledger2/run.json) | 01-01 18:26:44 | 1 | — | — | — | ledger |
| [R1-ledger](../../output/QA27/R1-ledger/run.json) | 01-01 18:27:19 | 1 | — | — | ledger | — |
| [R1-private](../../output/QA27/R1-private/run.json) | 01-01 18:28:30 | 13 | — | — | e29, e55 | — |
| [R0-pin-flow](../../output/QA27/R0-pin-flow/run.json) | 01-01 18:30:28 | 30 | — | — | — | pins |
| [R1-pin](../../output/QA27/R1-pin/run.json) | 01-01 18:31:58 | 30 | — | — | e36, pins | — |
| [R1-planner](../../output/QA27/R1-planner/run.json) | 01-01 18:33:09 | 65 | — | — | routes, planner | — |
| [R2-races](../../output/QA27/R2-races/run.json) | 01-01 18:34:51 | 48 | — | — | — | races |
| [R3-link](../../output/QA27/R3-link/run.json) | 01-01 18:36:14 | 53 | — | — | races | combined |
| [R4-ledgers](../../output/QA27/R4-ledgers/run.json) | 01-01 18:37:44 | 59 | — | — | combined, road, edits, payments | — |
| [R0-dock](../../output/QA27/R0-dock/run.json) | 01-01 18:40:00 | 28 | — | — | — | touch |
| [R1-dock](../../output/QA27/R1-dock/run.json) | 01-01 18:44:02 | 26 | — | — | — | touch |
| [R2-dock](../../output/QA27/R2-dock/run.json) | 01-01 18:46:01 | 40 | — | — | touch | editorial |
| [R3-nav](../../output/QA27/R3-nav/run.json) | 01-01 18:47:19 | 164 | fd1207ec2d | Thay đổi | navigation, tabs, saved, creation, slots, dates | editorial |
| [R4-entries](../../output/QA27/R4-entries/run.json) | 01-01 18:50:54 | 109 | 65fe9d4246 | Thay đổi | editorial, currency, budget | departure, denominations |
| [R5-forms](../../output/QA27/R5-forms/run.json) | 01-01 18:53:18 | 153 | b855f1bc15 | Thay đổi | departure, editorial, search, hours, discovery | split |
| [R6-units](../../output/QA27/R6-units/run.json) | 01-01 18:56:29 | 111 | 947432cdbe | — | denominations, split, payments, private-idea, map, guides | — |
| [R7-discover](../../output/QA27/R7-discover/run.json) | 01-01 18:58:57 | 93 | 75b27d47e2 | Thay đổi | reading, social | venue, pagination |
| [R8-discover](../../output/QA27/R8-discover/run.json) | 01-01 19:01:05 | 181 | 26c37b65c5 | — | venue, pageProgress, profile, message, post, storyplan, today | — |
| [R9-ideas](../../output/QA27/R9-ideas/run.json) | 01-01 19:04:43 | 243 | 26c37b65c5 | Thay đổi | places, return | order, ideas, position, publication |
| [R10-ideas](../../output/QA27/R10-ideas/run.json) | 01-01 19:09:52 | 480 | fac45e753a | Thay đổi | order, ideas, position, publication, places, return, search | — |
| [R11-group](../../output/QA27/R11-group/run.json) | 01-01 19:18:28 | 153 | f120dd23b5 | Thay đổi | switching, drafts, preview, packing | prep, assignment, poll, lifecycle, roles, split, language |
| [R12-group](../../output/QA27/R12-group/run.json) | 01-01 19:21:36 | 243 | cdb799f86a | — | prep, assignment, poll, lifecycle, split, language, packing, denominations, roles, venue, profile, today | — |
| [R13-community](../../output/QA27/R13-community/run.json) | 01-01 19:26:16 | 141 | cdb799f86a | Thay đổi | clear, photos, merge, integration, live | guideBack, credits |
| [R14-anchors](../../output/QA27/R14-anchors/run.json) | 01-01 19:29:11 | 56 | 758081064c | — | credits, position, live | guideBack, markers |
| [R15-batch](../../output/QA27/R15-batch/run.json) | 01-01 19:36:12 | 68 | 5259f593c5 | Thay đổi | markers, position, credits, live | guideBack |
| [R16-shelf](../../output/QA27/R16-shelf/run.json) | 01-01 19:40:18 | 340 | 8e9b10c873 | Thay đổi | guideBack, markers, position, discovery, private-idea, search, map, places | stability |
| [R17-interactions](../../output/QA27/R17-interactions/run.json) | 01-01 19:46:33 | 194 | e5baf7d4d5 | Thay đổi | motion, switching, message, return, planEdges | savedFlow |
| [R18-stableB](../../output/QA27/R18-stableB/run.json) | 01-01 19:50:25 | — | 7f07f0ab41 | — | stability, community, boundary, inbox | thread, slowPlaces, grid (dở) |
| [R19-safety](../../output/QA27/R19-safety/run.json) | 01-01 19:59:07 | 150 | 7f07f0ab41 | Thay đổi | ledgerEdges, timeEdges, planEdges, motionQuick, savedFlow | legacy |
| [R20-cards](../../output/QA27/R20-cards/run.json) | 01-01 20:02:13 | 323 | 59131f1cca | Thay đổi | legacy, thread, slowPlaces, order, photos, publication | grid |
| [R21-writer](../../output/QA27/R21-writer/run.json) | 01-01 20:08:08 | 158 | 1431d93a00 | — | writer, storyplan, profile, preview, reading, gridCoverage | gridReview |
| [R22-collection](../../output/QA27/R22-collection/run.json) | 01-01 20:11:52 | 116 | 1431d93a00 | Thay đổi | grid, position, ideas | edition, evening |
| [R23-chapters](../../output/QA27/R23-chapters/run.json) | 01-01 20:14:26 | 66 | 2ce0a97987 | — | editorial, social, gridCoverage | edition, evening |
| [R24-distribution](../../output/QA27/R24-distribution/run.json) | 01-01 20:16:05 | 133 | 2ce0a97987 | — | edition, dozen, guideBack, search | dockMotion |
| [R25-account](../../output/QA27/R25-account/run.json) | 01-01 20:18:56 | 99 | dc1bcc4bad | — | evening, roles, live | newcomer |
| [R26-frames](../../output/QA27/R26-frames/run.json) | 01-01 20:21:10 | 110 | dc1bcc4bad | — | engines, pressure, touch | newcomer, dockMotion |
| [R27-dockTrace](../../output/QA27/R27-dockTrace/run.json) | 01-01 20:23:38 | 105 | dc1bcc4bad | — | guideBack, stability | newcomer, dockMotion |
| [R28-native](../../output/QA27/R28-native/run.json) | 01-01 20:25:56 | 101 | dc1bcc4bad | Thay đổi | dockMotion, prep, today | newcomer, edits |
| [R29-path](../../output/QA27/R29-path/run.json) | 01-01 20:28:10 | 93 | 0185ce0009 | — | edits, engines, e36 | newcomer, invite |
| [R30-join](../../output/QA27/R30-join/run.json) | 01-01 20:30:21 | 49 | e9eb6525be | — | invite, newcomer, markers, pressure | — |
| [R31-p1](../../output/QA27/R31-p1/run.json) | 01-01 20:31:48 | 55 | e9eb6525be | — | e41, e29, e55, e36, split | — |
| [R32-p1](../../output/QA27/R32-p1/run.json) | 01-01 20:33:22 | 53 | e9eb6525be | — | e41, e29, e55, e36, split | — |
| [R33-p1](../../output/QA27/R33-p1/run.json) | 01-01 20:34:51 | 53 | e9eb6525be | — | e41, e29, e55, e36, split | — |
| [R34-boundaries](../../output/QA27/R34-boundaries/run.json) | 01-01 20:36:17 | 128 | e9eb6525be | — | combined, road, ledgerEdges, timeEdges, races, planEdges, evening, denominations | — |
| [R35-touch](../../output/QA27/R35-touch/run.json) | 01-01 20:39:02 | 219 | e9eb6525be | Thay đổi | pins, touch, dockMotion, editorial, edition, navigation, motion | — |
| [R36-plans](../../output/QA27/R36-plans/run.json) | 01-01 20:43:17 | 163 | 9544b1740b | Thay đổi | routes, planner, edits, savedFlow, live | proofAccess |
| [R37-browse](../../output/QA27/R37-browse/run.json) | 01-01 20:46:32 | 355 | 2917c7d9ec | Thay đổi | grid, position, dozen, ideas, private-idea, map, discovery, places, toolbar, edition, slowPlaces | — |
| [R38-query](../../output/QA27/R38-query/run.json) | 01-01 20:52:58 | 247 | 3e59d47a29 | — | search, hours, venue, boundary, pagination, guideBack, guides, proofAccess | reportAccess |
| [R39-people](../../output/QA27/R39-people/run.json) | 01-01 20:57:36 | 246 | 3e59d47a29 | — | prep, assignment, poll, lifecycle, language, packing, roles, today, rollback, ledger | reportAccess |
| [R40-create](../../output/QA27/R40-create/run.json) | 01-01 21:04:44 | 141 | 3e59d47a29 | — | tabs, saved, creation, slots, dates, departure, payments | budget, currency |
| [R41-story](../../output/QA27/R41-story/run.json) | 01-01 21:07:37 | 177 | 3e59d47a29 | Thay đổi | writer, storyplan, profile, preview, reading, photos, drafts | post |
| [R42-sharing](../../output/QA27/R42-sharing/run.json) | 01-01 21:11:06 | 346 | ca46772197 | Thay đổi | legacy, order, publication, merge, credits, clear, integration | — |
| [R43-circle](../../output/QA27/R43-circle/run.json) | 01-01 21:17:27 | 254 | b7082a5040 | — | community, thread, slowPlaces, inbox, return, social, message, switching, reportAccess, budget, currency, post | — |
| [R44-speed](../../output/QA27/R44-speed/run.json) | 01-01 21:22:14 | 71 | b7082a5040 | — | baseline, rollback, reportPages, ledger | — |
| [R44-join](../../output/QA27/R44-join/run.json) | 01-01 21:23:57 | 85 | b7082a5040 | — | invite, newcomer, markers, pressure, engines, proofAccess | — |
| [R44-boundaries](../../output/QA27/R44-boundaries/run.json) | 01-01 21:25:53 | 270 | b7082a5040 | — | combined, road, ledgerEdges, timeEdges, races, planEdges, evening, denominations, routes, planner, edits, savedFlow, live | — |
| [R44-touch](../../output/QA27/R44-touch/run.json) | 01-01 21:30:55 | 216 | b7082a5040 | — | pins, touch, dockMotion, editorial, edition, navigation, motion | — |
| [R44-p1-1](../../output/QA27/R44-p1-1/run.json) | 01-01 21:35:03 | 68 | b7082a5040 | — | e41, e29, e55, e36, split, reportAccess | — |
| [R44-p1-2](../../output/QA27/R44-p1-2/run.json) | 01-01 21:36:42 | 68 | b7082a5040 | — | e41, e29, e55, e36, split, reportAccess | — |
| [R44-p1-3](../../output/QA27/R44-p1-3/run.json) | 01-01 21:38:21 | 67 | b7082a5040 | — | e41, e29, e55, e36, split, reportAccess | — |
| [R45-stability](../../output/QA27/R45-stability/run.json) | 01-01 21:39:59 | 97 | b7082a5040 | — | stability | — |
| [R45-browse](../../output/QA27/R45-browse/run.json) | 01-01 21:44:44 | 520 | b7082a5040 | — | grid, position, dozen, ideas, private-idea, map, discovery, places, toolbar, steady | — |
| [R45-query](../../output/QA27/R45-query/run.json) | 01-01 21:53:56 | 173 | b7082a5040 | — | search, hours, venue, boundary, pagination, guideBack, guides, railEdges | — |
| [R45-people](../../output/QA27/R45-people/run.json) | 01-01 21:57:20 | 182 | b7082a5040 | — | prep, assignment, poll, lifecycle, language, packing, roles, today, rollback | — |
| [R45-create](../../output/QA27/R45-create/run.json) | 01-01 22:00:54 | 206 | b7082a5040 | — | tabs, saved, creation, slots, dates, departure, budget, currency, payments | — |
| [R45-story](../../output/QA27/R45-story/run.json) | 01-01 22:04:52 | 202 | b7082a5040 | — | writer, storyplan, profile, preview, reading, photos, post, drafts | — |
| [R45-sharing](../../output/QA27/R45-sharing/run.json) | 01-01 22:08:45 | 338 | b7082a5040 | — | legacy, order, publication, merge, credits, clear, integration | — |
| [R46-soak](../../output/QA27/R46-soak/run.json) | 01-01 22:15:01 | 7200 | b7082a5040 | — | stability | — |
| [R47-media](../../output/QA27/R47-media/run.json) | 01-02 00:15:36 | 51 | b7082a5040 | — | mediaRecovery, railMap, storyGoals | kayak |
| [R47-team](../../output/QA27/R47-team/run.json) | 01-02 00:16:58 | 31 | b7082a5040 | — | teamLoop | — |
| [R48-media](../../output/QA27/R48-media/run.json) | 01-02 00:18:04 | 57 | b7082a5040 | — | kayak, mediaRecovery, railMap, storyGoals | — |
| [R49-room](../../output/QA27/R49-room/run.json) | 01-02 00:20:09 | 13 | b7082a5040 | — | — | teamLoop |
| [R50-room](../../output/QA27/R50-room/run.json) | 01-02 00:21:32 | 23 | 60c0ed5246 | — | — | teamLoop |
| [R51-team](../../output/QA27/R51-team/run.json) | 01-02 00:22:39 | 34 | 60c0ed5246 | — | teamLoop | — |
| [R52-race](../../output/QA27/R52-race/run.json) | 01-02 00:26:20 | 22 | 60c0ed5246 | — | — | teamRace |
| [R53-race](../../output/QA27/R53-race/run.json) | 01-02 00:27:24 | 32 | d55e36d4ca | Có | teamRace | — |
| [R53-team](../../output/QA27/R53-team/run.json) | 01-02 00:28:30 | 33 | d55e36d4ca | Có | teamLoop | — |
| [R54-circle](../../output/QA27/R54-circle/run.json) | 01-02 00:32:12 | 147 | d55e36d4ca | Có | community, thread, slowPlaces, inbox, return, social, message, switching, reportAccess | — |
| [R54-p1-1](../../output/QA27/R54-p1-1/run.json) | 01-02 00:35:11 | 69 | d55e36d4ca | Có | e41, e29, e55, e36, split, reportAccess | — |
| [R54-p1-2](../../output/QA27/R54-p1-2/run.json) | 01-02 00:36:51 | 68 | d55e36d4ca | Có | e41, e29, e55, e36, split, reportAccess | — |
| [R54-p1-3](../../output/QA27/R54-p1-3/run.json) | 01-02 00:38:29 | 68 | d55e36d4ca | Có | e41, e29, e55, e36, split, reportAccess | — |
| [R54-boundaries](../../output/QA27/R54-boundaries/run.json) | 01-02 00:40:09 | 266 | d55e36d4ca | Có | combined, road, timeEdges, races, planEdges, evening, denominations, routes, planner, edits, savedFlow, live | ledgerEdges |
| [R54-touch](../../output/QA27/R54-touch/run.json) | 01-02 00:45:07 | 219 | d55e36d4ca | Có | pins, touch, dockMotion, editorial, edition, navigation, motion | — |
| [R54-speed](../../output/QA27/R54-speed/run.json) | 01-02 00:49:16 | 73 | d55e36d4ca | Có | baseline, rollback, reportPages, ledger | — |
| [R54-join](../../output/QA27/R54-join/run.json) | 01-02 00:51:00 | 88 | d55e36d4ca | Có | invite, newcomer, markers, pressure, engines, proofAccess | — |
| [R54-media](../../output/QA27/R54-media/run.json) | 01-02 00:53:00 | 57 | d55e36d4ca | Có | mediaRecovery, railMap, kayak, storyGoals | — |
| [R54-people](../../output/QA27/R54-people/run.json) | 01-02 00:54:29 | 188 | d55e36d4ca | Có | prep, assignment, poll, lifecycle, language, packing, roles, today | — |
| [R54-create](../../output/QA27/R54-create/run.json) | 01-02 00:58:09 | 210 | d55e36d4ca | Có | tabs, saved, creation, slots, dates, departure, budget, currency, payments | — |
| [R54-story](../../output/QA27/R54-story/run.json) | 01-02 01:02:11 | 199 | d55e36d4ca | Có | writer, storyplan, profile, preview, reading, photos, post, drafts | — |
| [R54-sharing](../../output/QA27/R54-sharing/run.json) | 01-02 01:06:01 | — | d55e36d4ca | — | legacy, order | publication (dở) |
| [R56-boundaries-1](../../output/QA27/R56-boundaries-1/run.json) | 01-02 01:09:29 | 261 | d55e36d4ca | Có | combined, road, ledgerEdges, timeEdges, races, planEdges, evening, denominations, routes, planner, edits, savedFlow, live | — |
| [R56-stability-1](../../output/QA27/R56-stability-1/run.json) | 01-02 01:14:19 | 95 | d55e36d4ca | Có | stability | — |
| [R56-browse-1](../../output/QA27/R56-browse-1/run.json) | 01-02 01:16:23 | 527 | d55e36d4ca | Có | grid, position, dozen, ideas, private-idea, map, discovery, places, toolbar, steady | — |
| [R56-query-1](../../output/QA27/R56-query-1/run.json) | 01-02 01:25:39 | 170 | d55e36d4ca | Có | search, hours, venue, boundary, pagination, guideBack, guides, railEdges | — |
| [R56-sharing-1](../../output/QA27/R56-sharing-1/run.json) | 01-02 01:28:58 | 334 | d55e36d4ca | Có | legacy, order, publication, merge, credits, clear, integration | — |
| [R56-soak-1](../../output/QA27/R56-soak-1/run.json) | 01-02 01:35:00 | — | d55e36d4ca | — | — | stability (dở) |
| [R58-mixed-1](../../output/QA27/R58-mixed-1/run.json) | 01-02 03:37:43 | 386 | d55e36d4ca | Có | venueMix, queryCost | — |
| [R59-profile-1](../../output/QA27/R59-profile-1/run.json) | 01-02 03:44:44 | 170 | d55e36d4ca | Có | profileReturn | — |
| [R60-foreground-1](../../output/QA27/R60-foreground-1/run.json) | 01-02 03:48:45 | 22 | d55e36d4ca | Có | foreground | — |
| [R61-soak-1](../../output/QA27/R61-soak-1/run.json) | 01-02 03:49:43 | 7200 | d55e36d4ca | Có | stability | — |

## Chuỗi P1 trên mã đích

Mỗi lượt mở lại hai trình giả lập sạch. Kiểm riêng dữ liệu sau ghi, phân quyền, cấp lại cùng lệnh, lấy số tiền từ tệp tải xuống và so các điểm chạm. Bảng chỉ nhận lượt hoàn tất cả bốn ca cùng kiểm tra chia tiền và thu hồi quyền, đặt lại chuỗi khi một lượt toàn bộ cùng mã bị lỗi. Nhật ký trên vẫn giữ những lần trượt.

| Lượt | E41 · từ chối 409 | E29 · tổng và thời gian hội tụ | E55 · tổng và dòng | E36 · khung và điểm bấm |
|---|---:|---|---|---|
| R54-p1-1 | [8](../../output/QA27/R54-p1-1/E41.json) | [78.000 đ · 299 ms](../../output/QA27/R54-p1-1/E29.json) | [80.000 đ · 2 dòng](../../output/QA27/R54-p1-1/E55.json) | [14 khung · 140 điểm](../../output/QA27/R54-p1-1/E36.json) |
| R54-p1-2 | [8](../../output/QA27/R54-p1-2/E41.json) | [78.000 đ · 299 ms](../../output/QA27/R54-p1-2/E29.json) | [80.000 đ · 2 dòng](../../output/QA27/R54-p1-2/E55.json) | [14 khung · 140 điểm](../../output/QA27/R54-p1-2/E36.json) |
| R54-p1-3 | [8](../../output/QA27/R54-p1-3/E41.json) | [78.000 đ · 334 ms](../../output/QA27/R54-p1-3/E29.json) | [80.000 đ · 2 dòng](../../output/QA27/R54-p1-3/E55.json) | [14 khung · 140 điểm](../../output/QA27/R54-p1-3/E36.json) |

Số nhóm đã đạt ở lượt kiểm gần nhất trên mã đích · 101/101.
Nhóm chưa đạt hoặc chưa chạy · không có.

Ngoài nhóm chính, kiểm riêng giá theo mã quán, đo chi phí truy vấn và kiểm thanh điều hướng sau khi thu hồi cẩm nang. Đã đạt 4/4. Còn thiếu · không có.

## Đối chiếu độ ổn định

Hai lượt đầy đủ gần nhất theo từng chế độ trên mã đích, kể cả lượt trượt. Chỉ khi chạy với --final mới xác minh lại ảnh, dữ liệu và thời gian quan sát của cả hai lượt.

- Nhanh · [R56-stability-1](../../output/QA27/R56-stability-1/run.json)
- Duy trì · [R61-soak-1](../../output/QA27/R61-soak-1/run.json)
