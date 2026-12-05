'use strict';
// Idempotent: safe to run many times. Creates the university, categories and the first super admin.
const env = require('./config/env');
const { connectDb, disconnectDb } = require('./config/db');
const University = require('./models/University');
const Category = require('./models/Category');
const User = require('./models/User');
const { hash } = require('./services/authService');

const CATEGORIES = [
  ['textbooks', 'Textbooks & notes', 'Course books, past papers and revision notes.', 'book', ['Course books', 'Past papers', 'Revision notes', 'Novels']],
  ['electronics', 'Electronics', 'Laptops, audio, chargers and accessories.', 'laptop', ['Laptops & computers', 'Audio & headphones', 'Chargers & power banks', 'Phones & tablets', 'Calculators', 'Cables & accessories']],
  ['phones', 'Phones', 'Handsets, chargers and cases.', 'phone', ['Smartphones', 'Cases & covers', 'Chargers']],
  ['fashion', 'Fashion', 'Clothes, shoes and bags.', 'shirt', ['Tops', 'Jackets', 'Shoes', 'Bags']],
  ['hostel', 'Hostel & home', 'Fridges, curtains and bedding.', 'home', ['Appliances', 'Bedding', 'Furniture']],
  ['food', 'Food & snacks', 'Homemade and packaged food.', 'utensils', ['Homemade', 'Packaged']],
  ['stationery', 'Stationery & lab', 'Calculators, lab coats and kits.', 'pencil', ['Calculators', 'Lab coats', 'Kits']],
  ['services', 'Student services', 'Tutoring, laundry and braiding.', 'wrench', ['Tutoring', 'Laundry', 'Braiding']],
];
const slugify = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function seed() {
  const ku = await University.findOneAndUpdate({ code: 'KU' },
    { name: 'Kenyatta University', shortName: 'KU', code: 'KU', emailDomain: 'ku.ac.ke', status: 'active' }, { upsert: true, new: true });

  let order = 0;
  for (const [slug, name, description, icon, subs] of CATEGORIES) {
    const parent = await Category.findOneAndUpdate({ slug }, { name, slug, description, icon, parentId: null, sortOrder: order += 1 }, { upsert: true, new: true });
    for (const sub of subs) {
      const subSlug = `${slug}-${slugify(sub)}`;
      await Category.findOneAndUpdate({ slug: subSlug }, { name: sub, slug: subSlug, parentId: parent._id, sortOrder: order += 1 }, { upsert: true });
    }
  }

  const { email, password } = env.seedAdmin;
  if (!(await User.exists({ email }))) {
    await User.create({ universityId: ku._id, fullName: 'KU Mart Admin', email, passwordHash: await hash(password), role: 'super_admin', emailVerified: true });
    console.log(`Created super admin: ${email}  (change this password after first login)`);
  }
  console.log('Seed complete.');
}

if (require.main === module) {
  connectDb().then(seed).then(disconnectDb).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = seed;
