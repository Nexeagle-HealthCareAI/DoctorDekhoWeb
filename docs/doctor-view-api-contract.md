# What Doctor Dekho needs from 1HMS for doctors

`/my-page` is the doctor's own view, `/join` is how a new doctor asks for a page. Both work today with what 1HMS already sends.
This lists what is missing, most useful first. Paths are proposals. All JSON, camelCase, times in UTC (ISO 8601).

**How the doctor is known.** `/contributor/*` calls carry the existing `X-Contributor-Session` header. Every route below must take the
doctor from that session and never from the request, answer 401 when the session is over, and 403 when the person is not a doctor.

## 1. Which doctor is signed in

`GET /contributor/me` gains one field: `"doctorId": "<directory doctor id>"`, or `null`.

Today the site works it out from the doctor's articles, or from a name only one listed doctor has. A doctor with neither sees "we could
not match you". Please also let a hospital doctor sign in with the number their hospital holds, without having written an article.

## 2. The doctor's numbers

`GET /contributor/doctor-summary?days=7` (7, 30 or 90)

```json
{
  "days": 7,
  "pageOpens": 41, "previousPageOpens": 30,
  "bookings": { "requested": 6, "confirmed": 5 }, "previousBookings": { "requested": 4, "confirmed": 4 },
  "google": { "shown": 184, "topSearch": "general doctor purnia", "upTo": "2026-12-30" }
}
```

- `pageOpens`: visits to `/doctors/{slug}` and `/doctors/{slug}/book`, one per visit, without crawlers. The site already sends these to `/public/track-*`.
- `bookings`: requests made through Doctor Dekho for this doctor, by the day they were made.
- `google` comes from Search Console, which the CMS reads; `null` when there is none. Search Console is about two days behind, so `upTo` says the last day counted.
- Send `null` for a number that is not known. Never send 0 for "not known".

## 3. The doctor's bookings

`GET /contributor/doctor-bookings?from=2027-01-01&days=7`

```json
{ "bookings": [{ "appointmentId": "…", "date": "2027-01-02", "startAt": "…", "patientName": "…", "age": 52, "sex": "Female", "status": "REQUESTED", "hospitalName": "…" }] }
```

- Only bookings with this doctor. Leave out the patient's mobile number and documents.
- `status`: `REQUESTED`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `NO_SHOW`.
- `POST /contributor/doctor-bookings/{id}/confirm` and `/decline` with an optional `reason`, if the hospital lets the doctor do this. Otherwise answer 403 and the site only shows the list.
- Please record each read and each change in the 1HMS audit log, as for any other patient data.

## 4. The doctor changes their own page

`PATCH /contributor/doctor-page` with any of `message` (200 characters, the one line to patients), `about`, `languages`, `photoUrl`.
A field left out is not changed. `GET /public/doctors` then sends `message`, and the doctor's page shows it.

Fee, timings, degrees and registration stay with the hospital or the NexEagle team. Until this exists, "Make your page stronger" sends the doctor's words to the team on WhatsApp.

## 5. A new doctor asks for a page

`POST /public/doctor-join-requests`, after the doctor's number is proved with the existing WhatsApp code:

```json
{ "fullName": "…", "registrationNumber": "…", "registrationCouncil": "…", "kind": "…", "degrees": "…", "years": 9, "place": "…", "town": "…", "hours": "…", "fee": 300, "speaks": ["Hindi"], "message": "…", "photoUrl": "…", "consent": true }
```

Answer `{ "reference": "DJ-1042" }`. The request waits in the CMS. Nothing is public until the team has checked the registration. Until this exists, `/join` sends the same details to the team on WhatsApp.

## 6. On `GET /public/doctors`

| Field | Why |
|---|---|
| `sex` | The "Lady doctor" filter. Not guessed from names. |
| `training`: `[{ "degree", "college", "year" }]` | The doctor's page lists training. Only the degrees are sent today. |
| `isRegistrationVerified` | Should be true only with a real number. |

## 7. For patients' bookings

| Need | Today |
|---|---|
| A token number in the answer to a booking, for hospitals that run a 1HMS queue | Every booking is a request |
| A promise the hospital keeps: confirmed or declined within 30 minutes, with a WhatsApp message either way | No time is promised |
| The patient cancels online | The patient calls the hospital |
