/** Store policy and help copy, shared by the policy pages and the homepage questions. */
export const policyContent: Record<string, { title: string; intro: string; sections: string[][] }> =
  {
    "shipping-returns": {
      title: "Shipping & Returns",
      intro: "Everyday essentials, delivered to your door.",
      sections: [
        [
          "Delivery",
          "Pan India delivery. Orders ship in 1–2 days. Delivery times vary by destination.",
        ],
        [
          "Shipping charges",
          "Free shipping on orders above ₹999. Standard shipping is ₹79 for other orders.",
        ],
        [
          "Returns & exchanges",
          "7 days easy returns and exchanges. Contact support with your order number. Items should be unworn and in original condition.",
        ],
      ],
    },
    privacy: {
      title: "Privacy Policy",
      intro: "Your privacy matters.",
      sections: [
        [
          "Stored preferences",
          "We save your shopping bag, wishlist, account name and order details in this browser to keep your experience consistent.",
        ],
        [
          "Payments",
          "Payment information is handled securely by our payment provider. Never enter sensitive card details in an unverified environment.",
        ],
        ["Your choices", "You can remove locally saved browsing data using the control below."],
      ],
    },
    terms: {
      title: "Terms & Conditions",
      intro: "A considered shopping experience.",
      sections: [
        [
          "Store operations",
          "This store provides real product listings, pricing and order management for the YEARTH storefront.",
        ],
        [
          "Prices & shipping",
          "Prices are in Indian Rupees. Shipping and discount amounts are shown at checkout before order confirmation.",
        ],
        [
          "Order confirmation",
          "Orders are confirmed only after payment and fulfilment details are reviewed and accepted.",
        ],
      ],
    },
    help: {
      title: "How can we help?",
      intro: "A few answers for your everyday essentials.",
      sections: [
        [
          "Which size should I choose?",
          "Choose your usual size for our signature oversized fit. Open the size guide on any product page to compare measurements.",
        ],
        ["When will my order ship?", "Orders ship in 1–2 days. We deliver across India."],
        [
          "Can I return my order?",
          "We offer 7 days easy returns and exchanges. Please contact our team with your order details.",
        ],
        [
          "How can I track an order?",
          "Go to My Orders and choose Track Order for a shipped order. Tracking information is updated as your parcel moves through fulfilment.",
        ],
      ],
    },
  };
