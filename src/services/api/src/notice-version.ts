// One thread or guide can overwrite its notification several times, even
// within a single millisecond. Bind acknowledgement to the snapshot shown.
export function noticeVersionOf(time: FirebaseFirestore.Timestamp) {
  return time.seconds + '_' + time.nanoseconds;
}
