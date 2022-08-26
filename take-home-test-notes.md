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
                    RetailProductListRow(product: product)
                }
            }
        }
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