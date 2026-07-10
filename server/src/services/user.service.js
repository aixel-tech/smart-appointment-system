// Update only the mutable profile fields (name, phone). Email and role are
// immutable via the API (SEC §3): the schema rejects them upstream, and this
// function touches nothing else as defence in depth. Takes the already-loaded
// req.user document so it stays trivially unit-testable.
export async function updateUserProfile(user, { name, phone }) {
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  await user.save();
  return user;
}
