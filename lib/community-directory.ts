
export type Affirmation =
  | "Affirming"
  | "Not Affirming"
  | "Not Verified";

export type Participation =
  | "Livestream"
  | "Interactive"
  | "Digital Formation"
  | "Virtual Only";

export type DirectoryCommunity = {
  id: string;
  name: string;
  address: string;
  city: string;
  state: string;
  denomination: string;
  category: string;
  website: string | null;
  joinUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  onlineNationwide: boolean;
  participation: Participation[];
  interests: string[];
  affirmation: Affirmation;
  affirmationSource: string | null;
  profileSource: string | null;
  description: string;
  photoUrl: string | null;
};

// Add communities here only after checking their
// official information or receiving confirmation.
//
// Example shape (not a real listing):
//
// {
//   id: "example-community",
//   name: "Example Community",
//   address: "",
//   city: "",
//   state: "",
//   denomination: "Interfaith",
//   category: "Digital Spiritual Community",
//   website: "https://example.org",
//   joinUrl: "https://example.org/join",
//   latitude: null,
//   longitude: null,
//   onlineNationwide: true,
//   participation: ["Interactive", "Virtual Only"],
//   interests: ["Spiritual Exploration"],
//   affirmation: "Not Verified",
//   affirmationSource: null,
//   profileSource: "https://example.org",
//   description: "Example only.",
//   photoUrl: null,
// }

export const communityDirectory: DirectoryCommunity[] = [];
