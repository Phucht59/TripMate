# Danh mục thao tác TripMate v1

Có 165 đường dẫn, 198 thao tác, gồm 28 đường dẫn quản trị mới và 6 đường dẫn vận hành DISC có trước. Xem [hợp đồng OpenAPI](../../../src/packages/api-contract/openapi.json) để tra trường bắt buộc, kiểu, giới hạn và cấu trúc từng biến thể. [Hướng dẫn vận hành](admin/huong-dan.md) chỉ rõ vai trò, địa bàn và duyệt độc lập. [Quy tắc dữ liệu](du-lieu.md) mô tả tác dụng phụ và khôi phục.

Mỗi dòng ghi khóa đường dẫn trong ngoặc nhọn, tham số truy vấn hoặc header và tên trường cấp đầu của các biến thể JSON. Trường có mặt ở một biến thể có thể vắng ở biến thể khác. Dấu gạch ngang biểu thị không có trường đặt tên ở cấp này. Đầu ra dùng mô tả của API. Kiểm phiên bản và khóa ghi theo chính schema, bao gồm dữ liệu lồng. Với danh sách có cursor, giữ nguyên bộ lọc, dùng tiếp con trỏ do máy chủ cấp.

¹ Đây là mức xác thực khai báo. Cờ duyệt công khai, điều kiện của dịch vụ, mã xác minh, phạm vi dữ liệu, trạng thái chặn và quyền đối tượng vẫn có hiệu lực. Mọi thao tác quản trị mới cần môi trường thử. Quyền nhân viên được kiểm lại sau từng lần thay đổi.

Xem [lỗi và quy tắc thử lại](../../../src/services/api/src/http.ts). Phản hồi lỗi có mã và requestId. Với nhập sai, field chỉ nêu tên an toàn hoặc nhóm trường. retryable cho phép thử lại khi bị giới hạn tốc độ hoặc khi tạm mất dịch vụ đọc. Tôn trọng retryAfterSeconds, dùng lại operationId khi xác nhận chưa rõ, tải lại khi xung đột phiên bản. Không tự gửi lại giao dịch ghi chưa đối soát.

Tạo lại từ src bằng `node scripts/tm94/catalogue.mjs`. Dùng thêm `--check` để phát hiện sai khác.

## auth

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `POST /v1/auth/otp/request-verification` | Đăng nhập, quyền đối tượng | locale | OTP result |
| `POST /v1/auth/otp/verify-email` | Đăng nhập, quyền đối tượng | locale, code | OTP result |
| `POST /v1/auth/otp/request-password-reset` | Cho phép khách¹ | locale, email | OTP result |
| `POST /v1/auth/otp/confirm-password-reset` | Cho phép khách¹ | locale, email, code, newPassword | OTP result |
| `POST /v1/auth/otp/request-data-deletion` | Cho phép khách¹ | locale, email | OTP result |
| `POST /v1/auth/otp/confirm-data-deletion` | Cho phép khách¹ | locale, email, code | OTP result |

## discovery

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `POST /v1/discovery/admin/process` | Vận hành DISC | — | Process a bounded Discovery batch |
| `GET /v1/discovery` | Cho phép khách¹ | round, leading, cursor, session, limit, surface, placeId, topic, destination, query | Current permitted travel suggestions |
| `POST /v1/discovery/feedback` | Đăng nhập, quyền đối tượng | events | Accept a bounded batch without revealing attribution |
| `GET /v1/discovery/access` | Đăng nhập, quyền đối tượng | — | My Discovery review access |
| `GET /v1/discovery/admin` | Vận hành DISC | kind, state, risk, reason, expiry, cursor | Discovery review queue after ordinary access checks |
| `POST /v1/discovery/admin/evidence` | Vận hành DISC | kind, id, generation, revision | On-demand activity summary for one currently reviewable source |
| `POST /v1/discovery/admin/policy` | Vận hành DISC | revision, reason, value, rollback | Activate a ranking version or restore a prior version |
| `POST /v1/discovery/admin/review` | Vận hành DISC | kind, id, generation, revision, action, category, reason, until | Time-limited editorial action |
| `POST /v1/discovery/admin/preview` | Vận hành DISC | scenario, value | Compare synthetic preferences using the same permitted sample |
| `GET /v1/discovery/mine` | Đăng nhập, quyền đối tượng | kind, id | Distribution status for the author |
| `POST /v1/discovery/appeal` | Đăng nhập, quyền đối tượng | kind, id, generation | Request review of the current edition |

## admin

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/admin/session` | Nhân viên, khóa truy cập | — | Staff session and currently granted workspaces |
| `POST /v1/admin/session/start` | Nhân viên, khóa truy cập | — | One-use passkey challenge |
| `POST /v1/admin/session/finish` | Nhân viên, khóa truy cập | credential | Confirm user verification |
| `POST /v1/admin/session/close` | Nhân viên, khóa truy cập | — | End this staff session |
| `GET /v1/admin/insights` | Phiên nhân viên, phạm vi vụ | from, to, version, stage, age, traffic, currency | Filtered offline product metrics and cost assumptions |
| `GET /v1/admin/operations` | Phiên nhân viên, phạm vi vụ | — | Hourly instance totals, recorded QA checks and discovery job backlog |
| `GET /v1/admin/quality/ranking` | Phiên nhân viên, phạm vi vụ | — | Current trial and prior revisions |
| `POST /v1/admin/quality/compare` | Phiên nhân viên, phạm vi vụ | revision, scenario, change | Read-only comparison for a synthetic profile |
| `GET /v1/admin/quality/proposals/{id}` | Phiên nhân viên, phạm vi vụ | — | Review the approved scope and impact |
| `POST /v1/admin/quality/proposals` | Phiên nhân viên, phạm vi vụ | revision, scenario, change, reason, operationId | Submit a limited trial for separate approval |
| `POST /v1/admin/content/preview` | Phiên nhân viên, phạm vi vụ | lines | Validate each line without importing |
| `POST /v1/admin/content/import` | Phiên nhân viên, phạm vi vụ | lines, operationId, reason | Atomic import of editorial drafts |
| `GET /v1/admin/content` | Phiên nhân viên, phạm vi vụ | after, code | Editorial drafts, with the author checklist |
| `GET /v1/admin/content/{code}` | Phiên nhân viên, phạm vi vụ | — | Review editorial facts and prior editions |
| `POST /v1/admin/content/{code}/changes` | Phiên nhân viên, phạm vi vụ | operationId, expectedVersion, reason, action, guide | Save or submit an editorial version |
| `GET /v1/admin/quality/sources` | Phiên nhân viên, phạm vi vụ | prefix | Eligibility funnel for editorial guides |
| `GET /v1/admin/places` | Phiên nhân viên, phạm vi vụ | search, issue, after | Scoped place directory |
| `POST /v1/admin/places/issues` | Phiên nhân viên, phạm vi vụ | operationId, id, issue, reason | Open a verification case without publishing |
| `GET /v1/admin/places/cases/{id}` | Phiên nhân viên, phạm vi vụ | — | Place facts and proposal |
| `POST /v1/admin/places/cases/{id}/preview` | Phiên nhân viên, phạm vi vụ | expectedRevision, fact, source | Reversible proposal and aggregate counts |
| `GET /v1/admin/cases` | Phiên nhân viên, phạm vi vụ | kind, state, priority, region, mine, search, from, to, sameOwner, period, after, limit | Cases and queue counts for the current scope |
| `GET /v1/admin/cases/{id}` | Phiên nhân viên, phạm vi vụ | — | Scoped detail and allowed actions |
| `GET /v1/admin/cases/{id}/photos/{index}` | Phiên nhân viên, phạm vi vụ | — | Scoped case evidence |
| `POST /v1/admin/cases/{id}/actions` | Phiên nhân viên, phạm vi vụ | operationId, expectedVersion, reason, action, support, place, decision, assignee, evidence | Versioned case command |
| `GET /v1/admin/staff` | Phiên nhân viên, phạm vi vụ | after | Provisioned staff, excluding credentials and session data |
| `POST /v1/admin/staff/changes` | Phiên nhân viên, phạm vi vụ | operationId, expectedVersion, reason, target, enabled, roles, regions | Submit a scoped access change |
| `GET /v1/admin/staff/changes/{id}` | Phiên nhân viên, phạm vi vụ | — | Review access changes before confirmation |
| `POST /v1/admin/audit/search` | Phiên nhân viên, phạm vi vụ | case, actor, action, from, until, cursor | Redacted audit search, 25 rows per page |

## account

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/account/safety` | Tài khoản hiện tại | after | Personal safety notices |
| `POST /v1/account/safety/{id}/appeals` | Tài khoản hiện tại | operationId, statement, source | Appeal receipt |
| `GET /v1/account/support` | Tài khoản hiện tại | — | My current posting status and case updates |
| `POST /v1/account/support` | Tài khoản hiện tại | operationId | Request a review of my posting status |
| `POST /v1/account/exports` | Tài khoản hiện tại | operationId | Short-lived owner-only export session |
| `POST /v1/account/deletion/cancel` | Tài khoản hiện tại | id, operationId | Withdraw a pending request |
| `GET /v1/account` | Đăng nhập, quyền đối tượng | feed | Signed-in account with optional first feed for active members |
| `POST /v1/account/onboarding` | Tài khoản hiện tại | handle, displayName, tastes, bio, coverId, automatic | Profile with a reserved handle |
| `POST /v1/account/unblock` | Tài khoản hiện tại | id, since | Remove one block from the current account |
| `POST /v1/account/reports` | Tài khoản hiện tại | operationId, type, targetId, placeId, reason | Report queued for moderation |
| `GET /v1/account/discovery` | Tài khoản hiện tại | — | Private Explore preferences |
| `PUT /v1/account/discovery` | Tài khoản hiện tại | version, personalized, adaptive, dismissed, prefer, less, hidden, authors, operationId | Replace my Explore preferences at a known version |
| `GET /v1/account/discovery/interests` | Tài khoản hiện tại | — | Active topic signals for this account |
| `GET /v1/account/blocks` | Tài khoản hiện tại | cursor | My block list |
| `GET /v1/account/export` | Chủ dữ liệu, mã xuất | cursor, group, x-tripmate-export | Actor-authored data, one group per page |
| `POST /v1/account/deletion-status` | Mã riêng | receiptId | Deletion status for the opaque receipt issued after OTP verification |
| `GET /v1/account/deletion` | Tài khoản hiện tại | — | Current account deletion request state |
| `GET /v1/account/hidden-posts` | Tài khoản hiện tại | cursor | Current actor’s hidden feed entries with authorized bylines |
| `GET /v1/account/questions` | Tài khoản hiện tại | cursor | My questions with a recent visible reply |
| `PUT /v1/account/featured-guide` | Tài khoản hiện tại | guideId | Replace the public guide featured on your profile |
| `GET /v1/account/memory-places` | Tài khoản hiện tại | cursor | Public place labels from my accessible memories |

## profiles

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/profiles/{handle}` | Cho phép khách¹ | — | Public travel profile |
| `PUT /v1/profiles/{handle}/follow` | Đăng nhập, quyền đối tượng | enabled | Relationship updated |
| `PUT /v1/profiles/{handle}/block` | Đăng nhập, quyền đối tượng | enabled | Relationship updated |
| `GET /v1/profiles/{handle}/featured-guide` | Cho phép khách¹ | — | Currently public itinerary selected by the author |

## place-areas

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/place-areas` | Cho phép khách¹ | — | Catalog destinations grouped by region |

## places

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/places` | Cho phép khách¹ | query, destination, cursor, discovery | Destination catalog with optional editorial matches |
| `GET /v1/places/{placeId}` | Cho phép khách¹ | — | Place facts, sources and local suggestions |
| `GET /v1/places/{placeId}/reviews` | Cho phép khách¹ | cursor, restore | Visible reviews for the canonical place |
| `PUT /v1/places/{placeId}/review` | Đăng nhập, quyền đối tượng | visitLength, stars, text, baseUpdatedAt | Actor review created or updated for this place |
| `DELETE /v1/places/{placeId}/review` | Đăng nhập, quyền đối tượng | baseUpdatedAt | Remove only the signed-in author’s matching review |

## community

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/community` | Cho phép khách¹ | cursor, restore, questions, mode, query, destination, placeId, handle, groupId, albumTripId | Visible community posts |
| `POST /v1/community` | Đăng nhập, quyền đối tượng | distribute, lockCover, sequence, experience, estimate, sharedVisit, purpose, albumTripId, groupId, operationId, kind, body, location, visibility, placeIds, mediaIds, photoDescriptions, guideId, guideVersion | Published post |

## posts

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `PUT /v1/posts/{postId}/hidden` | Đăng nhập, quyền đối tượng | hidden, operationId, previous | Change only this actor’s feed preference |
| `GET /v1/posts/{postId}/watch` | Đăng nhập, quyền đối tượng | — | My question subscription |
| `PUT /v1/posts/{postId}/watch` | Đăng nhập, quyền đối tượng | enabled, operationId, previous | Set my question subscription |
| `PUT /v1/posts/{postId}/heart` | Đăng nhập, quyền đối tượng | enabled | Current viewer reaction and total |
| `GET /v1/posts/{postId}` | Cho phép khách¹ | placeId, photoId, reader | Visible post, optionally bound to a place and photo |
| `PATCH /v1/posts/{postId}` | Đăng nhập, quyền đối tượng | distribute, lockCover, sequence, experience, estimate, operationId, baseRevision, body, visibility, confirmWiderAudience | Owner edited a caption or audience at the expected revision |
| `DELETE /v1/posts/{postId}` | Đăng nhập, quyền đối tượng | — | Owner withdrew the post, its discussion and attached media from view |
| `GET /v1/posts/{postId}/comments` | Cho phép khách¹ | cursor, restore, preview | Visible discussion |
| `POST /v1/posts/{postId}/comments` | Đăng nhập, quyền đối tượng | parentId, operationId, body, placeIds, placeNames | Published comment |
| `GET /v1/posts/{postId}/media/{mediaId}` | Cho phép khách¹ | — | WebP by default. Accept image/webp;variant=feed can return a smaller public feed image, identified by that Content-Type. The tile variant requests a smaller authorized grid image. Exact Accept also selects the authorized parent post or a public album fingerprint. Restricted album checks return WebP. A photo opening checks the parent and the live attachment together. |
| `GET /v1/posts/{postId}/recommendations` | Đăng nhập, quyền đối tượng | cursor | Visible place references in this discussion |
| `POST /v1/posts/{postId}/recommendations` | Đăng nhập, quyền đối tượng | commentId, placeId, action, operationId, enabled, items | Vote, save places privately or remove my comment |

## saved-ideas

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/saved-ideas` | Tài khoản hiện tại | cursor | My own notes and currently available editorial links |
| `POST /v1/saved-ideas` | Tài khoản hiện tại | operationId, sources, personalNote | Keep independent personal notes without copying source material |
| `PUT /v1/saved-ideas/{id}` | Tài khoản hiện tại | operationId, personalNote, version | Edit the private note without changing its source or sending group feedback |
| `DELETE /v1/saved-ideas/{id}` | Tài khoản hiện tại | version | Remove one personal note at its saved version |

## saved

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/saved` | Tài khoản hiện tại | cursor, restore, collectionId, kind | Actor-owned saved places, Living Guides and posts |
| `GET /v1/saved/{kind}/{id}` | Tài khoản hiện tại | — | Current access and collection by default. Exact bookmark Accept returns only whether this actor saved the ID, independent of current content access. |
| `PUT /v1/saved/{kind}/{id}` | Tài khoản hiện tại | enabled, display, collectionId, restoreOnly | Save, move or remove an entity |
| `GET /v1/saved/{placeId}` | Tài khoản hiện tại | — | Actor-owned save state |
| `PUT /v1/saved/{placeId}` | Tài khoản hiện tại | enabled, display, collectionId, restoreOnly | Save state updated |

## saved-collections

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/saved-collections` | Tài khoản hiện tại | cursor | Actor-owned saved collections |
| `POST /v1/saved-collections` | Tài khoản hiện tại | operationId, title | Created collection |
| `PUT /v1/saved-collections/{id}` | Tài khoản hiện tại | operationId, title, previous | Rename an existing collection of the current account |
| `POST /v1/saved-collections/{id}/remove` | Tài khoản hiện tại | previous | Move a bounded page to Unsorted before removing the collection |

## guides

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/guides` | Cho phép khách¹ | cursor, handle, placeId, discovery, destination, query | Guides or the first four visible Community teasers on the requested page. |
| `POST /v1/guides` | Đăng nhập, quyền đối tượng | distribute, title, destination, summary, tips, itinerary, visibility, travelMonth, operationId, guideId, expectedVersion | Published Living Guide version |
| `GET /v1/guides/{guideId}` | Cho phép khách¹ | version, preview | Versioned Living Guide |
| `DELETE /v1/guides/{guideId}` | Đăng nhập, quyền đối tượng | — | Guide withdrawn from every entry point |

## trips

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `POST /v1/trips/copy/status` | Quyền chuyến | operationId, guideId, version, startDate, remix | Owned trip for this exact copy request, if confirmed |
| `POST /v1/trips/copy` | Quyền chuyến | operationId, guideId, version, startDate, remix | Confirmed independent trip copy |
| `GET /v1/trips` | Đăng nhập, quyền đối tượng | cursor, totals, preferred, today | Actor trip index with stale entries redacted |
| `POST /v1/trips` | Đăng nhập, quyền đối tượng | secondEditorial, firstEditorial, firstIdea, agenda, operationId, title, destination, timezone, startDate, endDate, placeOrigin, firstPlaceId, firstLocation, firstCoordinates, savedPlaceIds, postPlaces, savedSchedule | Committed trip with its initial plan. Receipt replays return the ID only. |
| `DELETE /v1/trips/{tripId}` | Quyền chuyến | operationId, baseRevision | Trip removed from all authorization entry points |
| `GET /v1/trips/{tripId}` | Quyền chuyến | — | Current plan or viewer projection |
| `POST /v1/trips/{tripId}/copy` | Quyền chuyến | operationId | Independent trip created from a projection |
| `POST /v1/trips/{tripId}/apply` | Quyền chuyến | action, operationId, baseRevision, change, stopId, locked, mode, ideaId, intent, expected, stopIds, first, targetDay, travelMinutes, times, arrival, editorial, repeatOf, placeOrigin, fields, privateNote, placeIds, days, postId, state, startDate, endDate, overflow, timezone, date, undoOf, arrivalId, confirmedEarly, coordinates, join, separate, note, photo, placeId, location, suggestionId, support, day, time | Confirmed mutation with optimistic revision check |
| `GET /v1/trips/{tripId}/private` | Quyền chuyến | — | Private notes, reminders and check-ins belonging to this actor |
| `GET /v1/trips/{tripId}/suggestions/{suggestionId}/photo` | Quyền chuyến | entry | Current, authorized proposal image |
| `GET /v1/trips/{tripId}/suggestions` | Quyền chuyến | cursor, status | Member suggestions |
| `PUT /v1/trips/{tripId}/finance/permissions` | Quyền khoản tiền | operationId, uid, expected, manage | Grant or revoke finance management for a current membership |
| `GET /v1/trips/{tripId}/finance/history` | Quyền khoản tiền | cursor | My reconciliation events |
| `POST /v1/trips/{tripId}/finance/reconcile` | Quyền khoản tiền | from, to, currency, minorAmount, fund, action, operationId, version, id | Propose, cancel, dispute or confirm a transfer |
| `GET /v1/trips/{tripId}/finance/mine` | Bên đối soát | cursor | Personal settlement cases without itinerary or roster |
| `POST /v1/trips/{tripId}/finance/mine` | Bên đối soát | token, action, operationId, cursor | Resolve only my departure-related obligations |
| `PUT /v1/trips/{tripId}/finance/limits` | Quyền khoản tiền | visibility, category, limit, operationId, version | Set a private or shared category limit |
| `POST /v1/trips/{tripId}/finance/fund` | Quyền khoản tiền | action, amount, operationId, version, paid, category, note, splitWith, activityId, distinctActivity | Set a VND target or spend recorded contributions once |
| `GET /v1/trips/{tripId}/finance/expenses/{expenseId}` | Quyền khoản tiền | — | Remaining refundable amount in minor currency units |
| `POST /v1/trips/{tripId}/finance/expenses` | Quyền khoản tiền | kind, deposit, operationId, allocation, activityId, distinctActivity, originalAmount, currency, category, note, sourceId, expected, minorAmount | Post a shared split or an append-only refund |
| `GET /v1/trips/{tripId}/expenses/shared-summary` | Quyền khoản tiền | — | Current shared totals and limits only, without people or private ledger |
| `GET /v1/trips/{tripId}/expenses/overview` | Quyền khoản tiền | — | Planned budget, actual totals and group transfers |
| `GET /v1/trips/{tripId}/expenses` | Quyền khoản tiền | cursor, visibility | Common ledger or personal expenses |
| `POST /v1/trips/{tripId}/expenses` | Quyền khoản tiền | originalAmount, currency, category, note, visibility, payerUid, splitWith, operationId, baseRevision, expenseId, expectedVersion, booking, separatePayment, distinctActivity, offlineGrant, independentPrivate | Confirmed expense, preserving amount and currency |
| `GET /v1/trips/{tripId}/expenses/{expenseId}` | Quyền khoản tiền | visibility | Latest editable expense and trip revision |
| `DELETE /v1/trips/{tripId}/expenses/{expenseId}` | Quyền khoản tiền | operationId, baseRevision, visibility, expectedVersion, independentPrivate | Removed an expense and reconciled the ledger |
| `PUT /v1/trips/{tripId}/budget` | Quyền khoản tiền | currency, amount, baseRevision, operationId | Saved planned budget |
| `POST /v1/trips/{tripId}/settlements` | Quyền khoản tiền | from, to, currency, minorAmount, operationId | Settlement recorded in the ledger |
| `GET /v1/trips/{tripId}/rounds` | Quyền chuyến | — | Group choices, aggregate availability and my own answer |
| `POST /v1/trips/{tripId}/rounds` | Quyền chuyến | operationId, expected, action, setup, option, round, answer, choice, start, reason, baseRevision | Update a decision round atomically |
| `GET /v1/trips/{tripId}/rounds/history` | Quyền chuyến | cursor | Closed group decisions |
| `GET /v1/trips/{tripId}/idea-source` | Quyền chuyến | kind, id | Preview tags on an accessible TripMate link |
| `GET /v1/trips/{tripId}/suggestions/{suggestionId}/discussion` | Quyền chuyến | cursor | Contributions with currently readable sources |
| `POST /v1/trips/{tripId}/suggestions/{suggestionId}/discussion` | Quyền chuyến | action, operationId, note, baseRevision | Comment on or skip a shared idea |
| `GET /v1/trips/{tripId}/preparation` | Quyền chuyến | details | My checklist, optionally including my booking details |
| `POST /v1/trips/{tripId}/preparation` | Quyền chuyến | operationId, version, baseRevision, action, id, value, titles, done, mediaId | Update my private checklist |
| `GET /v1/trips/{tripId}/preparation/{entryId}/confirmation` | Quyền chuyến | — | My confirmation image |
| `GET /v1/trips/{tripId}/team-tasks` | Quyền chuyến | cursor, suggestionId | Shared assignments with deadlines derived from the current activity date |
| `POST /v1/trips/{tripId}/team-tasks` | Quyền chuyến | action, operationId, expected, suggestionId, title, daysBefore, member, baseRevision, backup, dependsOn, done | Assign one lead task per accepted idea or update its completion |
| `GET /v1/trips/{tripId}/share/preview` | Quyền chuyến | schedule, cost, selection, revision | Allowlisted server preview of a trip |
| `POST /v1/trips/{tripId}/share/guide` | Quyền chuyến | selection, confirmCost, operationId, baseRevision, includeSchedule, summary, tips, visibility, travelMonth | Published allowlisted guide |
| `GET /v1/trips/{tripId}/album` | Quyền chuyến | cursor | Group photos visible to this member |
| `GET /v1/trips/{tripId}/album/{photoId}/{version}` | Quyền chuyến | — | Authorized WebP |
| `GET /v1/trips/{tripId}/recap` | Quyền chuyến | — | My private recap and confirmed visit statistics |
| `POST /v1/trips/{tripId}/recap` | Quyền chuyến | action, operationId, expected, snapshot, edit | Save privately, share with contributors or withdraw |
| `GET /v1/trips/{tripId}/recaps` | Quyền chuyến | cursor | Current group recaps with authorized photos only |
| `GET /v1/trips/{tripId}/pending-invites` | Quyền chuyến | cursor | Current outgoing invitations for the trip owner |
| `GET /v1/trips/{tripId}/members` | Quyền chuyến | cursor | Members with active trip grants |
| `POST /v1/trips/{tripId}/invites` | Quyền chuyến | operationId, handle, role, note | Invitation created for a specific recipient |
| `POST /v1/trips/{tripId}/leave` | Quyền chuyến | operationId, grantVersion | Leave this grant only. Preserve private records, expenses and separate chat membership. |
| `POST /v1/trips/{tripId}/transfer` | Quyền chuyến | uid, operationId, grantVersion, baseRevision | Ownership transferred to a verified active member |
| `PUT /v1/trips/{tripId}/members/{uid}` | Quyền chuyến | role, grantVersion, chatVersion, removeFromChat | Role changed or grant revoked |
| `POST /v1/trips/edits` | Quyền chuyến | operationId, baseRevision | Confirmed or pending operation |

## media

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `DELETE /v1/media/{mediaId}` | Đăng nhập, quyền đối tượng | — | Retire an unused upload or remove media from a withdrawn post |
| `POST /v1/media/upload-intent` | Đăng nhập, quyền đối tượng | scope, bookingIntent, targetId, index, mime, bytes, sha256 | A single-use signed WebP upload URL |

## memories

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/memories` | Tài khoản hiện tại | cursor, tripId | Private album and footprint entries |
| `GET /v1/memories/{memoryId}` | Tài khoản hiện tại | — | Current private entry for resolving a concurrent edit |
| `PUT /v1/memories/{memoryId}` | Tài khoản hiện tại | detach, baseRevision, note, mediaIds | Saved private album entry |
| `PUT /v1/memories/{memoryId}/pin` | Tài khoản hiện tại | baseRevision, privatePin | Set or remove a coordinate on my private album entry |
| `GET /v1/memories/{memoryId}/media/{mediaId}` | Tài khoản hiện tại | — | Private memory WebP |
| `GET /v1/memories/{memoryId}/sharing` | Tài khoản hiện tại | — | Live permissions for my attached photos |
| `PUT /v1/memories/{memoryId}/sharing` | Tài khoản hiện tại | mediaId, audience, version, showDay, operationId, revision | Changed one photo permission |

## footprints

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/footprints` | Tài khoản hiện tại | — | My private place lists and map preferences |
| `POST /v1/footprints` | Tài khoản hiện tại | operationId, expected, action, list, placeId, enabled, hidden, id, day, abroad | Edit only my map without changing a check-in or album |
| `GET /v1/footprints/visits` | Tài khoản hiện tại | cursor | My permitted map entries |

## place-offers

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/place-offers/prefs` | Đăng nhập, quyền đối tượng | — | Private invitation preferences |
| `GET /v1/place-offers/contacts` | Đăng nhập, quyền đối tượng | cursor, placeId | Accepted direct chats, no trip grants |
| `GET /v1/place-offers` | Đăng nhập, quyền đối tượng | cursor | Pending place invitations only |
| `POST /v1/place-offers` | Đăng nhập, quyền đối tượng | action, operationId, expected, muted, threadId, placeId, enabled, id, reason | Update a private interest or handle a place invitation |

## invites

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `POST /v1/invites/{inviteId}/cancel` | Đăng nhập, quyền đối tượng | — | Close a pending invitation without changing membership |
| `POST /v1/invites/{inviteId}/decline` | Đăng nhập, quyền đối tượng | — | Close a pending invitation without changing membership |
| `GET /v1/invites/{inviteId}` | Đăng nhập, quyền đối tượng | — | Invitation preview for the recipient only |
| `POST /v1/invites/{inviteId}/accept` | Đăng nhập, quyền đối tượng | — | Accepted invitation and trip ID |

## inbox

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/inbox` | Đăng nhập, quyền đối tượng | cursor, box, forGroupPost, openFirst, openThread, unread | Actor-scoped conversations or message requests. Exact inbox-preview Accept returns only main shortcut avatars and an optional navigation hint. |
| `POST /v1/inbox` | Đăng nhập, quyền đối tượng | handle, tripId | Direct conversation or owner-created trip group |
| `POST /v1/inbox/{threadId}/leave` | Bên hội thoại | operationId, grantVersion | Leave a chat and its group posts without changing trip grants |
| `PUT /v1/inbox/{threadId}/members/{handle}` | Bên hội thoại | grantVersion, enabled | Update group chat membership independently of trip grants |
| `GET /v1/inbox/{threadId}` | Bên hội thoại | unread | Current direct conversation or trip group |
| `PUT /v1/inbox/{threadId}/request` | Bên hội thoại | declined | Recipient declines or restores a pending direct request without accepting |
| `POST /v1/inbox/{threadId}/accept` | Bên hội thoại | — | Message request accepted |
| `GET /v1/inbox/{threadId}/messages` | Bên hội thoại | cursor, restore | Messages with resolved attachments or the newest visible message ID and time for a head check |
| `POST /v1/inbox/{threadId}/messages` | Bên hội thoại | messageId, operationId, text, attachment, placeName | Message sent with an idempotent receipt |

## notifications

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/notifications` | Tài khoản hiện tại | cursor, mode | Actor-owned notifications with current deep links |
| `PUT /v1/notifications/{id}/read` | Tài khoản hiện tại | version | Mark the displayed notification read. A stale version returns 409 if the replacement is unread. |

## stories

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/stories` | Đăng nhập, quyền đối tượng | cursor | Visible stories within their 24-hour lifetime |
| `POST /v1/stories` | Đăng nhập, quyền đối tượng | operationId, photoId, caption | 24-hour story |
| `GET /v1/stories/{storyId}/photo` | Đăng nhập, quyền đối tượng | — | Full WebP by default. Accept image/webp;variant=story-portrait can return a centered preview for the story strip. |
| `DELETE /v1/stories/{storyId}` | Đăng nhập, quyền đối tượng | — | Withdraw own story and retire its image |
| `POST /v1/stories/{storyId}/reply` | Đăng nhập, quyền đối tượng | messageId, operationId, text | Direct message thread with the author |

## capabilities

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/capabilities` | Cho phép khách¹ | — | Enabled platform features |

## operations

| Thao tác | Điều kiện | Đầu vào | Kết quả |
|---|---|---|---|
| `GET /v1/operations/{id}` | Đăng nhập, quyền đối tượng | — | Actor-scoped operation receipt |
