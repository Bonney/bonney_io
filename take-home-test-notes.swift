struct RetailProduct: Codable {
    var barcode: String
    var description: String
    var id: String
    var image_url: String
    var name: String
    var retail_price: Int
}

struct RetailProductListRow: View {
    var product: RetailProduct

    var body: some View {
        HStack {
            AsyncImage()

            VStack(alignment: .leading) {
                Text(product.name)
                    .font(.title)
                    .fontWeight(.bold)

                Text(product.description)
                    .font(.body)
            }

            Button("Add to Cart") {
            }
        }
    }
}

struct CartView: View {
    var body: some View {
        Text("CART")
    }
}

/// A button that, when tapped, presents the shopping cart UI.
struct PresentCartButton: View {
    @State private var isActive: Bool = false
    var body: some View {
        Button {
            isActive.toggle()
        } label: {
            Label("View Cart", systemImage: "shoppingcart")
        }
        .sheet(isPresented: $isActive) {
            CartView()
        }
    }
}

class ShoppingCart: ObservableObject {
    @Published var contents: [RetailProduct]

    func add(_ product: [RetailProduct]) {
       contents.append(product)
    }

    fileprivate func calculateTotalCost() -> Double {
        contents
            .map { Double($0.retail_price) }
            .reduce(0, +)
    }

    @ViewBuilder func label(itemCount: Bool, totalCost: Bool) {
        var output: String = ""

        if itemCount {
            output.append(String(contents.count))
        }

        if itemCount && totalCost {
            output.append(" · ")
        }

        if totalCost {
            output.append("$") // @TODO: currency?
            output.append(String(self.calculateTotalCost()))
        }

        return Text(output)
    }
}

struct ContentView: View {
    @EnvironmentObject private var shoppingCart: ShoppingCart

    var body: some View {
        NavigationStack {
            ProductListView()
                .navigationDestination(for: RetailProduct.self) { product in
                    RetailProductDetailView(product: product)
                }
        }
        .toolbar {
            ToolbarItem(placement: .bottomBar) {
                VStack {
                    PresentCartButton()

                    shoppingCart.label(itemCount: true, totalCost: true)
                        .foregroundStyle(.secondary)
                }
            }     
        }
    }
}

struct ProductListView: View {
    @State private var search: String = ""
    @State private var fetchedProducts: [RetailProduct] = []

    var listData: [RetailProduct] {
       if search == "" || fetchedProducts.isEmpty {
            return []
       } else {
            return fetchedProducts.filter {
                $0.name.localizedCaseInsensitiveContains(search)
                || $0.description.localizedCaseInsensitiveContains(search)
            }
       }
    }

    var body: some View {
        List {
            if listData.isEmpty {
                ProgressView()
            } else {
                ForEach(listData) { product in
                    NavigationLink(value: product) {
                        RetailProductListRow(product: product)
                    }
                }
            }
        }
        .navigationTitle("Products")
        .searchable(text: $search)
        .task {
            fetchedProducts = await fetchProducts()
        }
    }

    fileprivate func fetchProducts() async throws -> [RetailProduct] {
        guard let endpoint = URL(string: "https://run.mocky.io/v3/4e23865c-b464-4259-83a3-061aaee400ba") else {
            return []
        }
        let (data, _) = await URLSession.......

        do {
            return try JSONDecoder().decode([RetailProduct].self, from: data) 
        } catch {
            print(error)
            return []
        }
    }
}