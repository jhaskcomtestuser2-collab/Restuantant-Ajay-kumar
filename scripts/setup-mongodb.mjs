import { MongoClient } from "mongodb";
import fs from "fs";
import path from "path";

// Automatically load .env.local or .env for standalone execution outside Next.js
for (const envFileName of [".env.local", ".env"]) {
  const envPath = path.resolve(process.cwd(), envFileName);
  if (fs.existsSync(envPath)) {
    try {
      if (typeof process.loadEnvFile === "function") {
        process.loadEnvFile(envPath);
      } else {
        const content = fs.readFileSync(envPath, "utf-8");
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith("#")) continue;
          const eqIdx = trimmed.indexOf("=");
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim();
            if (!process.env[key]) process.env[key] = val;
          }
        }
      }
    } catch {}
  }
}

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "restaurant_qr";
if (!uri) throw new Error("Set MONGODB_URI in .env.local or environment variables before running db:setup");

const validators = {
  users: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "email", "password_hash", "full_name", "role", "restaurant_id", "created_at"],
      properties: {
        id: { bsonType: "string" },
        email: { bsonType: "string" },
        password_hash: { bsonType: "string" },
        full_name: { bsonType: "string" },
        role: { enum: ["manager", "kitchen"] },
        restaurant_id: { bsonType: "string" },
        created_at: { bsonType: "string" },
      },
    },
  },
  settings: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "name", "tax_percentage", "currency", "updated_at"],
      properties: {
        id: { bsonType: "string" },
        name: { bsonType: "string" },
        hotel_name: { bsonType: "string" },
        tagline: { bsonType: "string" },
        logo: { bsonType: "string" },
        address: { bsonType: "string" },
        city: { bsonType: "string" },
        state: { bsonType: "string" },
        pincode: { bsonType: "string" },
        phone: { bsonType: "string" },
        email: { bsonType: "string" },
        gst_number: { bsonType: "string" },
        fssai_license: { bsonType: "string" },
        tax_percentage: { bsonType: ["double", "int", "long", "decimal"] },
        service_charge_percentage: { bsonType: ["double", "int", "long", "decimal"] },
        currency: { bsonType: "string" },
        invoice_footer: { bsonType: "string" },
        opening_hours: { bsonType: "string" },
        opening_time: { bsonType: "string" },
        closing_time: { bsonType: "string" },
        is_ordering_enabled: { bsonType: "bool" },
        closed_message: { bsonType: "string" },
        room_service_enabled: { bsonType: "bool" },
        updated_at: { bsonType: "string" },
      },
    },
  },
  tables: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "table_number", "seating_capacity", "qr_token", "status", "created_at"],
      properties: {
        id: { bsonType: "string" },
        table_number: { bsonType: "string" },
        section: { bsonType: "string" },
        floor: { bsonType: "string" },
        seating_capacity: { bsonType: ["int", "long", "double"] },
        is_room_service: { bsonType: "bool" },
        qr_token: { bsonType: "string" },
        status: { enum: ["available", "occupied", "bill_generated"] },
        created_at: { bsonType: "string" },
      },
    },
  },
  categories: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "name", "display_order", "is_active"],
      properties: {
        id: { bsonType: "string" },
        name: { bsonType: "string" },
        display_order: { bsonType: ["int", "long", "double"] },
        is_active: { bsonType: "bool" },
      },
    },
  },
  items: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "category_id", "name", "price", "image_url", "is_vegetarian", "is_available"],
      properties: {
        id: { bsonType: "string" },
        category_id: { bsonType: "string" },
        name: { bsonType: "string" },
        description: { bsonType: "string" },
        price: { bsonType: ["double", "int", "long", "decimal"] },
        image_url: { bsonType: "string" },
        is_vegetarian: { bsonType: "bool" },
        is_available: { bsonType: "bool" },
        display_order: { bsonType: ["int", "long", "double"] },
        prep_time_minutes: { bsonType: ["int", "long", "double"] },
        variants: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["id", "name", "price"],
            properties: {
              id: { bsonType: "string" },
              name: { bsonType: "string" },
              price: { bsonType: ["double", "int", "long", "decimal"] },
            },
          },
        },
        addons: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["id", "name", "price"],
            properties: {
              id: { bsonType: "string" },
              name: { bsonType: "string" },
              price: { bsonType: ["double", "int", "long", "decimal"] },
            },
          },
        },
        is_chef_special: { bsonType: "bool" },
        seed_source: { bsonType: "string" },
        source_name: { bsonType: "string" },
        source_page: { bsonType: ["int", "long", "double"] },
        price_label: { bsonType: "string" },
        price_status: { enum: ["fixed", "ask_team"] },
        dietary_type: { enum: ["vegetarian", "non_vegetarian", "veg_and_non_veg"] },
      },
    },
  },
  sessions: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "table_id", "session_number", "status", "opened_at"],
      properties: {
        id: { bsonType: "string" },
        table_id: { bsonType: "string" },
        session_number: { bsonType: ["int", "long", "double"] },
        status: { enum: ["active", "bill_generated", "paid", "closed", "cancelled"] },
        opened_at: { bsonType: "string" },
        closed_at: { bsonType: ["string", "null"] },
        customer_phone: { bsonType: "string" },
      },
    },
  },
  orders: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "order_number", "table_id", "session_id", "status", "subtotal", "items", "created_at"],
      properties: {
        id: { bsonType: "string" },
        order_number: { bsonType: ["int", "long", "double"] },
        table_id: { bsonType: "string" },
        session_id: { bsonType: "string" },
        status: { enum: ["placed", "accepted", "sent_to_kitchen", "preparing", "ready", "completed", "rejected"] },
        notes: { bsonType: "string" },
        subtotal: { bsonType: ["double", "int", "long", "decimal"] },
        coupon_id: { bsonType: "string" },
        coupon_code: { bsonType: "string" },
        discount: { bsonType: ["double", "int", "long", "decimal"] },
        coupon_released_at: { bsonType: "string" },
        items: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["id", "order_id", "menu_item_id", "item_name", "unit_price", "quantity", "line_total"],
            properties: {
              id: { bsonType: "string" },
              order_id: { bsonType: "string" },
              menu_item_id: { bsonType: "string" },
              item_name: { bsonType: "string" },
              unit_price: { bsonType: ["double", "int", "long", "decimal"] },
              quantity: { bsonType: ["int", "long", "double"] },
              special_instructions: { bsonType: "string" },
              line_total: { bsonType: ["double", "int", "long", "decimal"] },
            },
          },
        },
        created_at: { bsonType: "string" },
        updated_at: { bsonType: "string" },
        table_number: { bsonType: "string" },
        customer_phone: { bsonType: "string" },
      },
    },
  },
  invoices: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "invoice_number", "session_id", "table_id", "subtotal", "tax", "grand_total", "generated_at"],
      properties: {
        id: { bsonType: "string" },
        invoice_number: { bsonType: "string" },
        session_id: { bsonType: "string" },
        table_id: { bsonType: "string" },
        table_number: { bsonType: "string" },
        subtotal: { bsonType: ["double", "int", "long", "decimal"] },
        tax: { bsonType: ["double", "int", "long", "decimal"] },
        discount: { bsonType: ["double", "int", "long", "decimal"] },
        grand_total: { bsonType: ["double", "int", "long", "decimal"] },
        pdf_url: { bsonType: "string" },
        generated_at: { bsonType: "string" },
        items: { bsonType: "array" },
      },
    },
  },
  payments: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "invoice_id", "method", "amount", "paid_at"],
      properties: {
        id: { bsonType: "string" },
        invoice_id: { bsonType: "string" },
        method: { enum: ["cash", "upi", "card"] },
        amount: { bsonType: ["double", "int", "long", "decimal"] },
        paid_at: { bsonType: "string" },
      },
    },
  },
  customers: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "phone", "total_visits", "total_spent", "created_at", "updated_at"],
      properties: {
        id: { bsonType: "string" },
        phone: { bsonType: "string" },
        name: { bsonType: "string" },
        total_visits: { bsonType: ["int", "long", "double"] },
        total_spent: { bsonType: ["double", "int", "long", "decimal"] },
        last_visit_at: { bsonType: "string" },
        created_at: { bsonType: "string" },
        updated_at: { bsonType: "string" },
      },
    },
  },
  customer_visits: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "customer_id", "phone", "session_id", "payment_id", "amount", "visit_number", "visited_at"],
      properties: {
        id: { bsonType: "string" },
        customer_id: { bsonType: "string" },
        phone: { bsonType: "string" },
        session_id: { bsonType: "string" },
        payment_id: { bsonType: "string" },
        amount: { bsonType: ["double", "int", "long", "decimal"] },
        visit_number: { bsonType: ["int", "long", "double"] },
        visited_at: { bsonType: "string" },
      },
    },
  },
  coupons: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "code", "title", "discount_type", "discount_value", "minimum_order_value", "used_count", "status", "created_at", "updated_at"],
      properties: {
        id: { bsonType: "string" },
        code: { bsonType: "string" },
        title: { bsonType: "string" },
        discount_type: { enum: ["percentage", "fixed"] },
        discount_value: { bsonType: ["double", "int", "long", "decimal"] },
        minimum_order_value: { bsonType: ["double", "int", "long", "decimal"] },
        max_discount_amount: { bsonType: ["double", "int", "long", "decimal"] },
        max_uses: { bsonType: ["int", "long", "double"] },
        used_count: { bsonType: ["int", "long", "double"] },
        status: { enum: ["active", "used", "expired", "disabled"] },
        customer_id: { bsonType: "string" },
        customer_phone: { bsonType: "string" },
        expires_at: { bsonType: "string" },
        created_at: { bsonType: "string" },
        updated_at: { bsonType: "string" },
      },
    },
  },
  prebookings: {
    $jsonSchema: {
      bsonType: "object",
      required: ["id", "customer_name", "customer_phone", "event_type", "event_at", "guest_count", "menu_items", "status", "created_at", "updated_at"],
      properties: {
        id: { bsonType: "string" },
        customer_name: { bsonType: "string" },
        customer_phone: { bsonType: "string" },
        customer_email: { bsonType: "string" },
        event_type: { enum: ["birthday", "anniversary", "corporate", "family", "other"] },
        event_at: { bsonType: "string" },
        guest_count: { bsonType: ["int", "long", "double"] },
        menu_items: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["menu_item_id", "name", "quantity", "unit_price"],
            properties: {
              menu_item_id: { bsonType: "string" },
              name: { bsonType: "string" },
              quantity: { bsonType: ["int", "long", "double"] },
              unit_price: { bsonType: ["double", "int", "long", "decimal"] },
            },
          },
        },
        menu_notes: { bsonType: "string" },
        special_requests: { bsonType: "string" },
        status: { enum: ["pending", "confirmed", "declined", "cancelled", "completed"] },
        created_at: { bsonType: "string" },
        updated_at: { bsonType: "string" },
        confirmed_at: { bsonType: "string" },
        completed_at: { bsonType: "string" },
        cancelled_at: { bsonType: "string" },
        deduplication_key: { bsonType: "string" },
      },
    },
  },
};

const client = new MongoClient(uri);
try {
  await client.connect();
  const db = client.db(dbName);
  for (const [name, validator] of Object.entries(validators)) {
    const exists = await db.listCollections({ name }).hasNext();
    if (!exists) await db.createCollection(name, { validator, validationLevel: "moderate", validationAction: "error" });
    else await db.command({ collMod: name, validator, validationLevel: "moderate", validationAction: "error" });
  }
  // Preserve accidental double-payment records before enforcing one payment per invoice.
  const duplicatePayments = await db.collection("payments").aggregate([
    { $sort: { paid_at: 1, _id: 1 } },
    { $group: { _id: "$invoice_id", ids: { $push: "$_id" }, count: { $sum: 1 } } },
    { $match: { count: { $gt: 1 } } },
  ]).toArray();
  if (duplicatePayments.length) {
    const backup = db.collection("payment_duplicates");
    for (const duplicate of duplicatePayments) {
      const extraIds = duplicate.ids.slice(1);
      const extraPayments = await db.collection("payments").find({ _id: { $in: extraIds } }).toArray();
      if (extraPayments.length) await backup.insertMany(extraPayments.map((payment) => ({ ...payment, original_payment_id: payment._id, archived_at: new Date().toISOString(), archive_reason: "duplicate invoice payment" })));
      await db.collection("payments").deleteMany({ _id: { $in: extraIds } });
      console.log(`Archived ${extraPayments.length} duplicate payment(s) for invoice ${duplicate._id}`);
    }
  }

  await Promise.all([
    db.collection("users").createIndex({ email: 1 }, { unique: true }),
    db.collection("categories").createIndex({ id: 1 }, { unique: true }),
    db.collection("items").createIndex({ id: 1 }, { unique: true }),
    db.collection("items").createIndex({ category_id: 1, is_available: 1, display_order: 1 }),
    db.collection("tables").createIndex({ qr_token: 1 }, { unique: true }),
    db.collection("sessions").createIndex({ table_id: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["active", "bill_generated"] } } }),
    db.collection("orders").createIndex({ created_at: -1 }),
    db.collection("orders").createIndex({ session_id: 1, status: 1 }),
    db.collection("invoices").createIndex({ session_id: 1 }, { unique: true }),
    db.collection("payments").createIndex({ invoice_id: 1 }, { unique: true }),
    db.collection("customers").createIndex({ phone: 1 }, { unique: true }),
    db.collection("customer_visits").createIndex({ session_id: 1 }, { unique: true }),
    db.collection("customer_visits").createIndex({ customer_id: 1, visited_at: -1 }),
    db.collection("coupons").createIndex({ id: 1 }, { unique: true }),
    db.collection("coupons").createIndex({ code: 1 }, { unique: true }),
    db.collection("coupons").createIndex({ customer_id: 1, status: 1 }),
    db.collection("prebookings").createIndex({ deduplication_key: 1 }, { unique: true, sparse: true }),
    db.collection("prebookings").createIndex({ status: 1, event_at: 1 }),
    db.collection("prebookings").createIndex({ created_at: -1 }),
  ]);
  await db.collection("settings").updateOne(
    { id: "restaurant-default" },
    {
      $setOnInsert: {
        id: "restaurant-default",
        name: "Z CAFE & RESTRO",
        hotel_name: "Z CAFE & RESTRO",
        tagline: "Fresh food. Easy ordering.",
        logo: "Z",
        address: "First Floor, Z CAFE & RESTRO, Beur Jail Road, Anisabad, Patna, Bihar 800002",
        city: "Patna",
        state: "Bihar",
        pincode: "800002",
        phone: "+91 98765 43210",
        gst_number: "10KZPPK2402C1ZU",
        tax_percentage: 5,
        currency: "INR",
        invoice_footer: "Thank you for dining with us! We hope to serve you again soon.",
        opening_hours: "11:00 AM - 11:00 PM",
        opening_time: "11:00",
        closing_time: "23:00",
        is_ordering_enabled: true,
        closed_message: "The kitchen is closed. QR ordering opens tomorrow at 11:00 AM.",
        updated_at: new Date().toISOString(),
      },
    },
    { upsert: true },
  );
  await db.collection("counters").updateOne({ id: "numbers" }, { $setOnInsert: { id: "numbers", next_order_number: 100, next_session_number: 1000 } }, { upsert: true });
  console.log(`MongoDB schema ready: ${dbName}`);
} finally {
  await client.close();
}
