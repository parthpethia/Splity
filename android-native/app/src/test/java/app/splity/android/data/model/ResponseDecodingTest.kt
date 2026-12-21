package app.splity.android.data.model

import app.splity.android.data.remote.SplityApiClient
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ResponseDecodingTest {

    @Test
    fun groupScreenResponse_decodesServerPayloadWithoutUserIdInParticipantProfiles() {
        // Exact JSON shape returned by /api/mobile/groups/[groupId] including
        // participantProfiles entries lacking userId and nullable fields.
        val payload = """
            {
              "group": {
                "id": "grp_1",
                "name": "Goa Trip",
                "information": null,
                "currency": "₹",
                "currencyCode": null,
                "groupType": "trip",
                "simplifyDebts": true,
                "isDirect": false,
                "createdByUserId": "u1",
                "createdAt": "2026-12-20T10:00:00.000Z",
                "deleteAt": null,
                "participants": [
                  {"id": "p1", "name": "Parth", "userId": "u1", "email": "p@example.com", "groupId": "grp_1"},
                  {"id": "p2", "name": "Riya", "userId": null, "email": null, "groupId": "grp_1"}
                ]
              },
              "participantProfiles": {
                "p1": {"avatarUrl": "data:image/webp;base64,AAAA", "upiId": "parth@okicici"},
                "p2": {"avatarUrl": null, "upiId": null}
              },
              "isAdmin": true,
              "adminUserId": "u1",
              "myParticipantId": "p1",
              "expenses": [
                {
                  "id": "e1",
                  "title": "Dinner",
                  "amount": 24000,
                  "expenseDate": "2026-12-20T00:00:00.000Z",
                  "createdAt": "2026-12-20T10:00:00.000Z",
                  "isReimbursement": false,
                  "splitMode": "EVENLY",
                  "recurrenceRule": null,
                  "notes": null,
                  "originalAmount": null,
                  "originalCurrency": null,
                  "category": {"id": 1, "grouping": "Food", "name": "Dining"},
                  "paidBy": {"id": "p1", "name": "Parth"},
                  "payers": [],
                  "paidFor": [
                    {"participant": {"id": "p1", "name": "Parth"}, "shares": 1},
                    {"participant": {"id": "p2", "name": "Riya"}, "shares": 1}
                  ],
                  "_count": {"documents": 0, "comments": 0}
                }
              ],
              "totalExpenseCount": 1,
              "hasMore": false,
              "nextOffset": 1,
              "balances": {
                "p1": {"paid": 24000, "paidFor": 12000, "total": 12000},
                "p2": {"paid": 0, "paidFor": 12000, "total": -12000}
              },
              "reimbursements": [{"from": "p2", "to": "p1", "amount": 12000}],
              "simplifiedReimbursements": [{"from": "p2", "to": "p1", "amount": 12000}],
              "pairwiseReimbursements": [{"from": "p2", "to": "p1", "amount": 12000}],
              "activities": [
                {
                  "id": "a1",
                  "groupId": "grp_1",
                  "time": "2026-12-20T10:00:00.000Z",
                  "activityType": "CREATE_EXPENSE",
                  "participantId": "p1",
                  "expenseId": "e1",
                  "data": "Dinner",
                  "expense": {"id": "e1", "title": "Dinner", "amount": 24000}
                }
              ],
              "categories": [{"id": 1, "grouping": "Food", "name": "Dining"}],
              "stats": {
                "totalGroupSpending": 24000,
                "myPaid": 24000,
                "myShare": 12000,
                "summary": {
                  "expenseCount": 1,
                  "totalSpending": 24000,
                  "averageExpense": 24000,
                  "largestExpense": {"title": "Dinner", "amount": 24000},
                  "firstDate": "2026-12-20",
                  "lastDate": "2026-12-20"
                },
                "byCategory": [{"categoryId": 1, "grouping": "Food", "name": "Dining", "total": 24000}],
                "byParticipant": [{"participantId": "p1", "name": "Parth", "paid": 24000, "paidCount": 1, "share": 12000}]
              }
            }
        """.trimIndent()

        val decoded = SplityApiClient.apiJson.decodeFromString(GroupScreenResponse.serializer(), payload)
        assertEquals("Goa Trip", decoded.group.name)
        assertEquals("parth@okicici", decoded.participantProfiles["p1"]?.upiId)
        assertNull(decoded.participantProfiles["p1"]?.userId)
        assertEquals(12000L, decoded.balances["p1"]?.total)
        assertEquals(1, decoded.expenses.size)
        assertTrue(!decoded.hasMore)
    }

    @Test
    fun friendDetailResponse_decodesServerPayloadSafely() {
        val payload = """
            {
              "details": {
                "friend": {
                  "id": "f1",
                  "userId": "u1",
                  "friendUserId": "u2",
                  "name": "Riya",
                  "email": "riya@example.com",
                  "directGroupId": "dg1",
                  "createdAt": "2026-12-20T10:00:00.000Z",
                  "avatarUrl": null,
                  "upiId": "riya@ybl"
                },
                "directGroup": {
                  "id": "dg1",
                  "name": "You & Riya",
                  "currency": "₹",
                  "currencyCode": "INR",
                  "groupType": "direct",
                  "simplifyDebts": true,
                  "isDirect": true,
                  "createdAt": "2026-12-20T10:00:00.000Z",
                  "participants": [{"id": "dp1", "name": "Parth", "userId": "u1"}]
                },
                "directExpenses": [],
                "directBalance": -5000,
                "totalBalances": [{"currency": "₹", "currencyCode": "INR", "amount": -5000}],
                "sharedGroups": [],
                "participantProfiles": {
                  "dp1": {"avatarUrl": null, "upiId": null}
                }
              }
            }
        """.trimIndent()

        val decoded = SplityApiClient.apiJson.decodeFromString(FriendDetailResponse.serializer(), payload)
        assertEquals("Riya", decoded.details.friend.name)
        assertEquals("riya@ybl", decoded.details.friend.upiId)
        assertEquals(-5000L, decoded.details.directBalance)
    }

    @Test
    fun matchContactsResponse_decodesMatchedContactsSafely() {
        val payload = """
            {
              "matches": [
                {
                  "contactId": "42",
                  "splitsyUserId": "u-priya",
                  "splitsyName": "Priya Sharma",
                  "email": null,
                  "phoneNumber": "+919876543210",
                  "avatarUrl": "https://example.com/p.png",
                  "upiId": "priya@okicici",
                  "alreadyFriend": false,
                  "friendId": null
                }
              ]
            }
        """.trimIndent()

        val decoded = SplityApiClient.apiJson.decodeFromString(MatchContactsResponse.serializer(), payload)
        assertEquals(1, decoded.matches.size)
        assertEquals("42", decoded.matches[0].contactId)
        assertEquals("u-priya", decoded.matches[0].splitsyUserId)
        assertEquals("Priya Sharma", decoded.matches[0].splitsyName)
        assertNull(decoded.matches[0].email)
        assertTrue(!decoded.matches[0].alreadyFriend)
    }
}
