import { PrismaClient } from "@prisma/client";
import { addDays } from "date-fns";

const prisma = new PrismaClient();

async function main() {
  await prisma.listing.upsert({
    where: { id: "listing_7453" },
    update: {},
    create: {
      id: "listing_7453",
      name: "2B N1 A - 29 Shoreditch Heights",
      channel: "hostaway",
      reviews: {
        create: [
          {
            id: "rev_1",
            source: "hostaway",
            reviewType: "host-to-guest",
            status: "published",
            rating: null,
            categoriesJson: JSON.stringify([
              { category: "cleanliness", rating: 10 },
              { category: "communication", rating: 10 },
              { category: "respect_house_rules", rating: 10 },
            ]),
            submittedAt: new Date("2020-08-21T22:45:14Z"),
            guestName: "Shane Finkelstein",
            publicText: "Shane and family are wonderful! Would definitely host again :)",
            approved: false,
          },
          {
            id: "rev_2",
            source: "hostaway",
            reviewType: "guest-to-host",
            status: "published",
            rating: 9,
            categoriesJson: JSON.stringify([
              { category: "cleanliness", rating: 9 },
              { category: "location", rating: 8 },
              { category: "communication", rating: 10 },
            ]),
            submittedAt: addDays(new Date("2020-08-21T22:45:14Z"), 3),
            guestName: "Alex",
            publicText: "Great place, super responsive host.",
            approved: true,
          },
        ],
      },
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
