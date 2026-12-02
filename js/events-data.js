/*
  Modern Fourth Way gatherings.

  To add a gathering, copy the example below into the list, take away the
  comment marks, and fill it in. Times are Central time ("-06:00" in winter,
  "-05:00" from mid-March to early November). A gathering moves to "Past
  gatherings" by itself once its end time has passed.

  Fields:
    id          short name with no spaces, used for sign-ups in Klaviyo
                (e.g. "2027-01-evening"). Never change it after people sign up.
    title       the gathering's name
    type        "Evening talk", "Workshop", "Ongoing group", ...
    start, end  date and time, e.g. "2027-01-14T19:00-06:00"
    town        e.g. "Crystal Lake, IL"
    home        true for a gathering in our home. The page then shows only the
                town, every sign-up is a request the hosts approve, and the
                address is sent only to approved guests. NEVER put the home
                address in this file: everything here is public.
    venue       public venue only (when home is false): name and address
    description two or three sentences on what will happen
    price       "Free", or e.g. "$20, payable at the door"
    seats       how many places (optional)
    status      optional: "full" (stops sign-ups) or "cancelled"

  Example:

  {
    id: '2027-01-evening',
    title: 'An Evening on Self-Remembering',
    type: 'Evening talk',
    start: '2027-01-14T19:00-06:00',
    end: '2027-01-14T21:00-06:00',
    town: 'Anytown, IL',
    home: true,
    description: 'A short talk on the first practice of the book, then time to try it together and compare notes.',
    price: 'Free',
    seats: 12
  },
*/
window.MFW_EVENTS = [
];
